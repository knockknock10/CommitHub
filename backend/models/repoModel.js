import "./modelConfig.js";
import { repositoryFields } from "./modelConfig.js";
import { createModelAdapter } from "./prismaModelAdapter.js";

const Repository = createModelAdapter("Repository", repositoryFields);
export default Repository;
