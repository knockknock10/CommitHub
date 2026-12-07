import "./modelConfig.js";
import { userFields } from "./modelConfig.js";
import { createModelAdapter } from "./prismaModelAdapter.js";

const User = createModelAdapter("User", userFields);
export default User;
