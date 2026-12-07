import "./modelConfig.js";
import { organizationMembershipFields } from "./modelConfig.js";
import { createModelAdapter } from "./prismaModelAdapter.js";

export const ORG_ROLES = ["OWNER", "ADMIN", "MEMBER"];
const OrganizationMembership = createModelAdapter("OrganizationMembership", organizationMembershipFields);
export default OrganizationMembership;
