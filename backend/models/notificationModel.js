import "./modelConfig.js";
import { notificationFields } from "./modelConfig.js";
import { createModelAdapter } from "./prismaModelAdapter.js";

export const NOTIFICATION_TYPES = [
    "ISSUE_CREATED", "ISSUE_COMMENTED", "PR_CREATED", "PR_COMMENTED", "PR_REVIEWED",
    "PR_APPROVED", "PR_CHANGES_REQUESTED", "PR_REVIEW_REQUIREMENTS_MET", "PR_MERGED",
    "PR_CLOSED", "PR_REOPENED", "MENTION", "REPOSITORY_STARRED", "RELEASE_PUBLISHED",
    "REPOSITORY_FORKED"
];
const Notification = createModelAdapter("Notification", notificationFields);
export default Notification;
