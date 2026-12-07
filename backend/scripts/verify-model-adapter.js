import 'dotenv/config';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import prisma from '../config/prisma.js';
import User from '../models/userModel.js';
import Repository from '../models/repoModel.js';
import PullRequest from '../models/pullRequestModel.js';
import Issue from '../models/issueModel.js';
import Comment from '../models/commentModel.js';
import Activity from '../models/activityModel.js';
import BranchProtection from '../models/branchProtectionModel.js';

const id = () => crypto.randomBytes(12).toString('hex');
const ids = { user: id(), repository: id(), pullRequest: id(), issue: id(), activity: id(), comment: id() };
const prefix = `adapter_${ids.user}`;

async function main() {
    if (process.env.NODE_ENV !== 'test') {
        throw new Error('This write test is only allowed with NODE_ENV=test against a disposable PostgreSQL database.');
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
        const duplicateStar = await User.collection.updateOne(
            { _id: ids.user },
            { $addToSet: { starRepo: ids.repository } }
        );
        assert.equal(firstStar.modifiedCount, 1, 'raw collection update must report the first change');
        assert.equal(duplicateStar.modifiedCount, 0, 'raw collection update must not bump timestamps for no-op addToSet');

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

        const caseInsensitive = await User.findOne({ email: `${ids.user}@ADAPTER.INVALID` })
            .collation({ locale: 'en', strength: 2 });
        assert.equal(caseInsensitive?._id, ids.user, 'collation strength 2 must perform case-insensitive equality');

        const matchingUsers = await User.find({ userName: { $regex: '^ADAPTER_', $options: 'i' } }).lean();
        assert.ok(matchingUsers.some((item) => item._id === ids.user), 'regex search should map to a case-insensitive prefix query');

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
        assert.equal(projectedMultipleReviewFields.reviews[0].comment, undefined,
            'combined nested projections must omit unrequested embedded fields');

        const excludedReviewField = await PullRequest.findById(ids.pullRequest).select('-reviews.reviewer');
        assert.equal(excludedReviewField.reviews[0].reviewer, undefined,
            'nested exclusion projections must remove the requested embedded field');
        assert.equal(excludedReviewField.reviews[0].state, 'approved',
            'nested exclusions must preserve the remaining embedded fields');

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
        await prisma.notification.deleteMany({ where: { repository: ids.repository } });
        await prisma.activity.deleteMany({ where: { id: ids.activity } });
        await prisma.branchProtection.deleteMany({ where: { repository: ids.repository } });
        await prisma.comment.deleteMany({ where: { id: ids.comment } });
        await prisma.issue.deleteMany({ where: { id: ids.issue } });
        await prisma.pullRequest.deleteMany({ where: { id: ids.pullRequest } });
        await prisma.repository.deleteMany({ where: { id: ids.repository } });
        await prisma.user.deleteMany({ where: { id: ids.user } });
        await prisma.$disconnect();
    }
}

main().catch((error) => {
    console.error(`Prisma model adapter verification failed: ${error.stack || error.message}`);
    process.exitCode = 1;
});
