import "./modelConfig.js";
import { collaboratorFields } from "./modelConfig.js";
import { createModelAdapter } from "./prismaModelAdapter.js";

export const COLLABORATOR_ROLES = ["owner", "maintainer", "developer", "reporter", "read_only"];
const Collaborator = createModelAdapter("Collaborator", collaboratorFields);
export default Collaborator;
