import "./modelConfig.js";
import { teamRepoPermissionFields } from "./modelConfig.js";
import { createModelAdapter } from "./prismaModelAdapter.js";

const TeamRepoPermission = createModelAdapter("TeamRepoPermission", teamRepoPermissionFields);
export default TeamRepoPermission;
