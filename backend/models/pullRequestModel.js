import "./modelConfig.js";
import { pullRequestFields } from "./modelConfig.js";
import { createModelAdapter } from "./prismaModelAdapter.js";

const PullRequest = createModelAdapter("PullRequest", pullRequestFields);
export default PullRequest;
