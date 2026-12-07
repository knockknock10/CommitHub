import 'dotenv/config';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import prisma from '../config/prisma.js';
import { assertDisposableTestDatabase } from '../config/testDatabaseGuard.js';
import User from '../models/userModel.js';
import Repository from '../models/repoModel.js';
import PullRequest from '../models/pullRequestModel.js';
import Issue from '../models/issueModel.js';
import Comment from '../models/commentModel.js';
import Activity from '../models/activityModel.js';
import BranchProtection from '../models/branchProtectionModel.js';

const id = () => crypto.randomBytes(12).toString('hex');
const ids = { user: id(), sortedUser: id(), repository: id(), pullRequest: id(), issue: id(), activity: id(), comment: id() };
const prefix = `adapter_${ids.user}`;

async function main() {
    assertDisposableTestDatabase();
    if (process.env.COMMIT_HUB_ALLOW_DISPOSABLE_DB_TESTS !== '1') {
        throw new Error('Set COMMIT_HUB_ALLOW_DISPOSABLE_DB_TESTS=1 to opt into adapter verification writes on the dedicated local test database.');
    }

    try {
        const user = await User.create({
            _id: ids.user,
            userName: prefix,
            name: 'Adapter verification',
            email: `${ids.user}@adapter.invalid`,
            password: 'test-hash',
            repositories: [],
            followedUsers: [],
            starRepo: []
        });
        assert.equal(user._id, ids.user, 'create must preserve explicit ObjectId-compatible IDs');

        await User.create({
            _id: ids.sortedUser,
            userName: `${prefix}_newest`,
            name: 'Sort verification',
            email: `${ids.sortedUser}@adapter.invalid`,
            password: 'test-hash',
            createdAt: new Date('2999-01-01T00:00:00.000Z'),
            updatedAt: new Date('2999-01-01T00:00:00.000Z')
        });
        const sortedUsers = await User.find({ _id: { $in: [ids.user, ids.sortedUser] } })
            .sort({ createdAt: 'desc' }).lean();
        assert.equal(sortedUsers[0]._id, ids.sortedUser,
            'string desc sort direction must return newer records first');

        const repository = await Repository.create({
            _id: ids.repository,
            name: 'adapter-verification',
            owner: user._id,
            branches: ['main']
        });
        repository.description = 'document save path';
        await repository.save();

        const populatedRepository = await Repository.findById(ids.repository)
            .populate('owner', 'userName email');
        assert.equal(populatedRepository.owner.userName, prefix, 'simple populate must preserve response keys');

        await Repository.updateOne({ _id: ids.repository }, {
            $addToSet: { branches: 'feature/adapter' }
        });
        await Repository.updateOne({ _id: ids.repository }, { $inc: { stars: 1 } });
        const incrementedRepository = await Repository.findByIdAndUpdate(
            ids.repository,
            { $inc: { stars: 1 } },
            { new: true }
        );
        assert.equal(incrementedRepository.stars, 2, 'findOneAndUpdate increments must be applied atomically');
        const updatedRepository = await Repository.findById(ids.repository).lean();
        assert.ok(updatedRepository.branches.includes('feature/adapter'));
        assert.equal(updatedRepository.stars, 2);
        await Repository.updateMany({ owner: ids.user }, { $inc: { forks: 2 } });
        assert.equal((await Repository.findById(ids.repository).lean()).forks, 2, 'updateMany increments must be applied by PostgreSQL');

        const firstStar = await User.collection.updateOne(
            { _id: ids.user },
            { $addToSet: { starRepo: ids.repository } }
        );
        const beforeDuplicateStar = await User.findById(ids.user).select('updatedAt').lean();
        const duplicateStar = await User.collection.updateOne(
            { _id: ids.user },
            { $addToSet: { starRepo: ids.repository } }
        );
        const afterDuplicateStar = await User.findById(ids.user).select('updatedAt').lean();
        assert.equal(firstStar.modifiedCount, 1, 'raw collection update must report the first change');
        assert.equal(duplicateStar.modifiedCount, 0, 'raw collection update must not report a no-op addToSet');
        assert.equal(new Date(afterDuplicateStar.updatedAt).getTime(), new Date(beforeDuplicateStar.updatedAt).getTime(),
            'a no-op addToSet must not bump updatedAt');

        const concurrentRepositoryId = id();
        const concurrentStarResults = await Promise.all(Array.from({ length: 5 }, () =>
            User.collection.updateOne({ _id: ids.user }, { $addToSet: { starRepo: concurrentRepositoryId } })
        ));
        assert.equal(concurrentStarResults.reduce((sum, result) => sum + result.modifiedCount, 0), 1,
            'concurrent addToSet must make exactly one change');

        const eachRepositoryIds = [id(), id()];
        await User.updateOne({ _id: ids.user }, { $addToSet: { repositories: { $each: eachRepositoryIds } } });
        const afterEach = await User.findById(ids.user).lean();
        assert.ok(eachRepositoryIds.every((value) => afterEach.repositories.includes(value)),
            '$each must append every distinct item to PostgreSQL array columns');
        await User.collection.updateOne({ _id: ids.user }, { $pull: { starRepo: concurrentRepositoryId } });
        const afterPull = await User.findById(ids.user).lean();
        assert.equal(afterPull.starRepo.includes(concurrentRepositoryId), false, 'atomic pull must remove an array item');

        const selectedUser = await User.findByIdAndUpdate(
            ids.user,
            { bio: 'updated through findByIdAndUpdate' },
            { new: true }
        ).select('-password');
        assert.equal(selectedUser.bio, 'updated through findByIdAndUpdate');
        assert.equal(Object.hasOwn(selectedUser, 'password'), false, 'select exclusion must not leak password hashes');
        assert.ok(selectedUser.createdAt instanceof Date || selectedUser.createdAt,
            'negative projections must retain createdAt');
        assert.ok(selectedUser.updatedAt instanceof Date || selectedUser.updatedAt,
            'negative projections must retain updatedAt');

        const caseInsensitive = await User.findOne({ email: `${ids.user}@ADAPTER.INVALID` })
            .collation({ locale: 'en', strength: 2 });
        assert.equal(caseInsensitive?._id, ids.user, 'collation strength 2 must perform case-insensitive equality');

        const matchingUsers = await User.find({ userName: { $regex: '^ADAPTER_', $options: 'i' } }).lean();
        assert.ok(matchingUsers.some((item) => item._id === ids.user), 'regex search should map to a case-insensitive prefix query');
        const regexObjectMatch = await User.find({ email: new RegExp("\\.invalid$") }).lean();
        assert.ok(regexObjectMatch.some((item) => item._id === ids.user),
            'RegExp objects with escaped literals and a suffix anchor must map to the equivalent SQL filter');
        await assert.rejects(
            () => User.find({ userName: /^adapter.+/i }).lean(),
            /Unsupported regular-expression operator/,
            'unsupported regex operators must fail explicitly instead of silently returning incorrect matches'
        );

        await PullRequest.create({
            _id: ids.pullRequest,
            number: 1,
            repository: ids.repository,
            author: ids.user,
            sourceBranch: 'feature/adapter',
            targetBranch: 'main',
            title: 'Adapter verification PR',
            reviews: [{ _id: id(), reviewer: ids.user, state: 'approved', createdAt: new Date().toISOString() }],
            comments: [{ _id: id(), author: ids.user, content: 'adapter comment' }]
        });
        const populatedPullRequest = await PullRequest.findById(ids.pullRequest)
            .populate('reviews.reviewer', 'userName email')
            .populate('comments.author', 'userName email');
        assert.equal(populatedPullRequest.reviews[0].reviewer.userName, prefix);
        assert.equal(populatedPullRequest.comments[0].author.userName, prefix);
        const nestedOwnerPopulation = await PullRequest.findById(ids.pullRequest)
            .populate({
                path: 'repository',
                select: 'name',
                populate: { path: 'owner', select: 'userName' }
            });
        assert.equal(nestedOwnerPopulation.repository.name, 'adapter-verification');
        assert.equal(nestedOwnerPopulation.repository.owner.userName, prefix);
        assert.equal(Object.hasOwn(nestedOwnerPopulation.repository.owner, 'password'), false,
            'nested population must never expose User.password');
        const reviewId = populatedPullRequest.reviews[0]._id;
        assert.equal(populatedPullRequest.reviews.id(reviewId).state, 'approved', 'embedded review arrays must support Mongoose-style id lookup');
        populatedPullRequest.reviews.push({ reviewer: ids.user, state: 'commented', comment: 'new review', reviewedCommit: 'abc123' });
        const generatedReviewId = populatedPullRequest.reviews[1]._id;
        assert.match(generatedReviewId, /^[a-f0-9]{24}$/);
        assert.ok(populatedPullRequest.reviews[1].createdAt && populatedPullRequest.reviews[1].updatedAt,
            'new embedded reviews must receive IDs and timestamps');
        await populatedPullRequest.save();
        assert.equal(populatedPullRequest.reviews.id(generatedReviewId).state, 'commented',
            'save must rehydrate embedded document-array helpers');
        const projectedReviews = await PullRequest.findById(ids.pullRequest).select('reviews.state');
        assert.equal(projectedReviews.reviews[0].state, 'approved', 'nested JSONB field projections must retain embedded values');
        assert.equal(projectedReviews.reviews[0].reviewer, undefined, 'nested projections must exclude unselected embedded fields');

        const projectedMultipleReviewFields = await PullRequest.findById(ids.pullRequest)
            .select('reviews.state reviews.reviewer');
        assert.equal(projectedMultipleReviewFields.reviews[0].state, 'approved',
            'multiple nested includes from one JSONB column must be merged');
        assert.equal(projectedMultipleReviewFields.reviews[0].reviewer, ids.user,
            'all requested nested fields must survive a combined projection');
        assert.equal(projectedMultipleReviewFields.reviews[1].comment, undefined,
            'combined nested projections must omit unrequested embedded fields');

        const unselectedReviews = await PullRequest.findById(ids.pullRequest).select('-reviews');
        assert.throws(
            () => unselectedReviews.set('reviews.0.state', 'approved'),
            /unselected field: reviews/,
            'nested writes must not replace an unselected JSONB column with a partial value'
        );

        const excludedReviewField = await PullRequest.findById(ids.pullRequest).select('-reviews.reviewer');
        assert.equal(excludedReviewField.reviews[0].reviewer, undefined,
            'nested exclusion projections must remove the requested embedded field');
        assert.equal(excludedReviewField.reviews[0].state, 'approved',
            'nested exclusions must preserve the remaining embedded fields');

        const concurrentWriterA = await PullRequest.findById(ids.pullRequest);
        const concurrentWriterB = await PullRequest.findById(ids.pullRequest);
        concurrentWriterA.reviews.push({ reviewer: ids.user, state: 'changes_requested', comment: 'writer A' });
        concurrentWriterB.reviews.push({ reviewer: ids.user, state: 'commented', comment: 'writer B' });
        concurrentWriterA.comments.push({ author: ids.user, content: 'concurrent comment A' });
        concurrentWriterB.comments.push({ author: ids.user, content: 'concurrent comment B' });
        await Promise.all([concurrentWriterA.save(), concurrentWriterB.save()]);
        const afterConcurrentSaves = await PullRequest.findById(ids.pullRequest).lean();
        assert.ok(afterConcurrentSaves.reviews.some((review) => review.comment === 'writer A'));
        assert.ok(afterConcurrentSaves.reviews.some((review) => review.comment === 'writer B'),
            'concurrent review appends must not overwrite each other');
        assert.ok(afterConcurrentSaves.comments.some((comment) => comment.content === 'concurrent comment A'));
        assert.ok(afterConcurrentSaves.comments.some((comment) => comment.content === 'concurrent comment B'),
            'concurrent comment appends must not overwrite each other');

        await Issue.create({
            _id: ids.issue,
            title: 'Adapter issue',
            description: 'Aggregation check',
            status: 'open',
            repository: ids.repository,
            author: ids.user
        });
        const grouped = await Issue.aggregate([
            { $match: { repository: ids.repository, status: 'open' } },
            { $group: { _id: '$repository', count: { $sum: 1 } } }
        ]);
        assert.equal(grouped[0]?.count, 1, 'the supported match/group/sum pipeline must return the grouped count');

        const comment = await Comment.create({
            _id: ids.comment,
            content: 'temporary comment',
            author: ids.user,
            issue: ids.issue
        });
        const deletion = await comment.deleteOne();
        assert.equal(deletion.deletedCount, 1, 'document.deleteOne must remove the row and report its count');
        assert.equal(await Comment.countDocuments({ _id: ids.comment }), 0);

        await Activity.create({
            _id: ids.activity,
            actor: ids.user,
            type: 'REPOSITORY_CREATED',
            repository: ids.repository,
            metadata: { source: 'adapter-verification' }
        });
        const activityDocument = await Activity.findById(ids.activity);
        activityDocument.set('metadata.audit.marker', 'nested-set-preserved');
        await activityDocument.save();
        const savedActivity = await Activity.findById(ids.activity).lean();
        assert.equal(savedActivity.metadata.audit.marker, 'nested-set-preserved',
            'dotted-path document mutations must be persisted under their top-level model field');

        const nestedActivity = await Activity.findById(ids.activity)
            .populate('actor', 'userName email')
            .populate({
                path: 'repository',
                select: 'name visibility',
                populate: { path: 'owner', select: 'userName' }
            });
        assert.equal(nestedActivity.repository.owner.userName, prefix, 'nested populate must preserve nested reference fields');

        const protection = await BranchProtection.findOneAndUpdate(
            { repository: ids.repository, branch: 'main' },
            { enabled: true, requiredApprovals: 1, dismissStaleReviews: true },
            { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
        );
        assert.equal(protection.repository, ids.repository, 'findOneAndUpdate upsert must persist a new row');

        assert.equal(await Repository.countDocuments({ owner: ids.user }), 1);
        assert.equal(await User.exists({ _id: ids.user }) !== null, true);
        console.log('Prisma model adapter verification passed: CRUD, document mutation/deletion, filters, collation, regex, JSON projections, atomic counters/arrays, $each, aggregation, upsert, and nested populate.');
    } finally {
        const cleanupSteps = [
            ['notifications', () => prisma.notification.deleteMany({ where: { repository: ids.repository } })],
            ['activities', () => prisma.activity.deleteMany({ where: { id: ids.activity } })],
            ['branch protections', () => prisma.branchProtection.deleteMany({ where: { repository: ids.repository } })],
            ['comments', () => prisma.comment.deleteMany({ where: { id: ids.comment } })],
            ['issues', () => prisma.issue.deleteMany({ where: { id: ids.issue } })],
            ['pull requests', () => prisma.pullRequest.deleteMany({ where: { id: ids.pullRequest } })],
            ['repositories', () => prisma.repository.deleteMany({ where: { id: ids.repository } })],
            ['users', () => prisma.user.deleteMany({ where: { id: { in: [ids.user, ids.sortedUser] } } })]
        ];
        for (const [label, cleanup] of cleanupSteps) {
            try {
                await cleanup();
            } catch (error) {
                console.error(`Adapter verification cleanup failed for ${label}:`, error.message);
            }
        }
        try {
            await prisma.$disconnect();
        } catch (error) {
            console.error('Adapter verification Prisma disconnect failed:', error.message);
        }
    }
}

main().catch((error) => {
    console.error(`Prisma model adapter verification failed: ${error.stack || error.message}`);
    process.exitCode = 1;
});
