import "./modelConfig.js";
import { reviewCommentFields } from "./modelConfig.js";
import { createModelAdapter } from "./prismaModelAdapter.js";

const ReviewComment = createModelAdapter("ReviewComment", reviewCommentFields);
export default ReviewComment;
