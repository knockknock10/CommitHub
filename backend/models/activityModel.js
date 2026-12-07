import "./modelConfig.js";
import { activityFields } from "./modelConfig.js";
import { createModelAdapter } from "./prismaModelAdapter.js";

export const ACTIVITY_TYPES = [
    "REPOSITORY_CREATED", "BRANCH_CREATED", "COMMIT_CREATED", "ISSUE_CREATED",
    "ISSUE_COMMENTED", "PR_CREATED", "PR_COMMENTED", "PR_REVIEWED", "PR_APPROVED",
    "PR_CHANGES_REQUESTED", "PR_MERGED", "PR_CLOSED", "PR_REOPENED", "TAG_CREATED",
    "RELEASE_PUBLISHED", "REPOSITORY_STARRED", "REPOSITORY_FORKED", "COLLABORATOR_ADDED",
    "COLLABORATOR_UPDATED", "COLLABORATOR_REMOVED"
];
const Activity = createModelAdapter("Activity", activityFields);
export default Activity;
