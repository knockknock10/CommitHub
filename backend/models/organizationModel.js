import "./modelConfig.js";
import { organizationFields } from "./modelConfig.js";
import { createModelAdapter } from "./prismaModelAdapter.js";

const Organization = createModelAdapter("Organization", organizationFields);
export default Organization;
