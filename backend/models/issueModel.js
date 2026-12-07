import "./modelConfig.js";
import { issueFields } from "./modelConfig.js";
import { createModelAdapter } from "./prismaModelAdapter.js";

const Issue = createModelAdapter("Issue", issueFields);
export default Issue;
