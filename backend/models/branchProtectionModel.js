import "./modelConfig.js";
import { branchProtectionFields } from "./modelConfig.js";
import { createModelAdapter } from "./prismaModelAdapter.js";

const BranchProtection = createModelAdapter("BranchProtection", branchProtectionFields);
export default BranchProtection;
