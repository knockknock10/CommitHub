import "./modelConfig.js";
import { teamMembershipFields } from "./modelConfig.js";
import { createModelAdapter } from "./prismaModelAdapter.js";

export const TEAM_ROLES = ["maintainer", "member"];
const TeamMembership = createModelAdapter("TeamMembership", teamMembershipFields);
export default TeamMembership;
