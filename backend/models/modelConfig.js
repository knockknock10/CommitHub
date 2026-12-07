import { registerModelConfig } from './prismaModelAdapter.js';

export const userFields = ['userName', 'name', 'bio', 'email', 'password', 'repositories', 'followedUsers', 'starRepo'];
export const repositoryFields = ['name', 'description', 'visibility', 'owner', 'organization', 'upstreamRepository', 'stars', 'forks', 'branches', 'prCount'];
export const pullRequestFields = ['number', 'repository', 'sourceRepository', 'author', 'sourceBranch', 'targetBranch', 'title', 'description', 'status', 'reviews', 'comments', 'mergedAt', 'mergedBy', 'mergeSourceCommitId', 'mergeCommitId'];
export const issueFields = ['title', 'description', 'status', 'repository', 'label', 'author', 'assignee'];
export const commentFields = ['content', 'author', 'issue'];
export const reviewCommentFields = ['pullRequest', 'repository', 'author', 'commit', 'filePath', 'line', 'side', 'body', 'parentComment', 'review', 'resolved', 'resolvedBy', 'resolvedAt', 'outdated'];
export const activityFields = ['actor', 'type', 'repository', 'issue', 'pullRequest', 'tag', 'release', 'commitId', 'metadata'];
export const notificationFields = ['recipient', 'actor', 'type', 'repository', 'issue', 'pullRequest', 'comment', 'release', 'read', 'message'];
export const collaboratorFields = ['repository', 'user', 'role', 'invitedBy'];
export const branchProtectionFields = ['repository', 'branch', 'enabled', 'requiredApprovals', 'dismissStaleReviews'];
export const releaseFields = ['repository', 'tagName', 'title', 'description', 'author', 'status', 'publishedAt'];
export const tagFields = ['repository', 'name', 'commitId', 'creator'];
export const organizationFields = ['name', 'slug', 'description', 'avatar', 'visibility', 'owner'];
export const organizationMembershipFields = ['organization', 'user', 'role'];
export const teamFields = ['name', 'organization', 'description', 'createdBy'];
export const teamMembershipFields = ['team', 'user', 'role'];
export const teamRepoPermissionFields = ['repository', 'team', 'role'];

const configs = {
    User: { fields: userFields, relations: {} },
    Repository: { fields: repositoryFields, relations: {
        owner: { model: 'User', delegate: 'user', targetFields: ['userName', 'email', 'name', 'bio'] },
        organization: { model: 'Organization', delegate: 'organization', targetFields: ['name', 'slug', 'avatar', 'visibility'] },
        upstreamRepository: { model: 'Repository', delegate: 'repository', targetFields: ['name', 'description', 'visibility', 'owner', 'organization'] }
    } },
    PullRequest: { fields: pullRequestFields, relations: {
        repository: { model: 'Repository', delegate: 'repository' },
        sourceRepository: { model: 'Repository', delegate: 'repository' },
        author: { model: 'User', delegate: 'user' },
        mergedBy: { model: 'User', delegate: 'user' }
    } },
    Issue: { fields: issueFields, relations: {
        repository: { model: 'Repository', delegate: 'repository' },
        author: { model: 'User', delegate: 'user' },
        assignee: { model: 'User', delegate: 'user' }
    } },
    Comment: { fields: commentFields, relations: {
        author: { model: 'User', delegate: 'user' },
        issue: { model: 'Issue', delegate: 'issue' }
    } },
    ReviewComment: { fields: reviewCommentFields, relations: {
        pullRequest: { model: 'PullRequest', delegate: 'pullRequest' },
        repository: { model: 'Repository', delegate: 'repository' },
        author: { model: 'User', delegate: 'user' },
        parentComment: { model: 'ReviewComment', delegate: 'reviewComment' },
        resolvedBy: { model: 'User', delegate: 'user' }
    } },
    Activity: { fields: activityFields, relations: {
        actor: { model: 'User', delegate: 'user' },
        repository: { model: 'Repository', delegate: 'repository' },
        issue: { model: 'Issue', delegate: 'issue' },
        pullRequest: { model: 'PullRequest', delegate: 'pullRequest' },
        tag: { model: 'Tag', delegate: 'tag' },
        release: { model: 'Release', delegate: 'release' }
    } },
    Notification: { fields: notificationFields, relations: {
        recipient: { model: 'User', delegate: 'user' },
        actor: { model: 'User', delegate: 'user' },
        repository: { model: 'Repository', delegate: 'repository' },
        issue: { model: 'Issue', delegate: 'issue' },
        pullRequest: { model: 'PullRequest', delegate: 'pullRequest' },
        comment: { model: 'Comment', delegate: 'comment' },
        release: { model: 'Release', delegate: 'release' }
    } },
    Collaborator: { fields: collaboratorFields, relations: {
        repository: { model: 'Repository', delegate: 'repository' },
        user: { model: 'User', delegate: 'user' },
        invitedBy: { model: 'User', delegate: 'user' }
    } },
    BranchProtection: { fields: branchProtectionFields, relations: {
        repository: { model: 'Repository', delegate: 'repository' }
    } },
    Release: { fields: releaseFields, relations: {
        repository: { model: 'Repository', delegate: 'repository' },
        author: { model: 'User', delegate: 'user' }
    } },
    Tag: { fields: tagFields, relations: {
        repository: { model: 'Repository', delegate: 'repository' },
        creator: { model: 'User', delegate: 'user' }
    } },
    Organization: { fields: organizationFields, relations: {
        owner: { model: 'User', delegate: 'user' }
    } },
    OrganizationMembership: { fields: organizationMembershipFields, relations: {
        organization: { model: 'Organization', delegate: 'organization' },
        user: { model: 'User', delegate: 'user' }
    } },
    Team: { fields: teamFields, relations: {
        organization: { model: 'Organization', delegate: 'organization' },
        createdBy: { model: 'User', delegate: 'user' }
    } },
    TeamMembership: { fields: teamMembershipFields, relations: {
        team: { model: 'Team', delegate: 'team' },
        user: { model: 'User', delegate: 'user' }
    } },
    TeamRepoPermission: { fields: teamRepoPermissionFields, relations: {
        repository: { model: 'Repository', delegate: 'repository' },
        team: { model: 'Team', delegate: 'team' }
    } }
};

for (const [name, config] of Object.entries(configs)) registerModelConfig(name, config);
export default configs;
