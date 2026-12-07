import "./modelConfig.js";
import { commentFields } from "./modelConfig.js";
import { createModelAdapter } from "./prismaModelAdapter.js";

const Comment = createModelAdapter("Comment", commentFields);
export default Comment;
