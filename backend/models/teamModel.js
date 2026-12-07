import "./modelConfig.js";
import { teamFields } from "./modelConfig.js";
import { createModelAdapter } from "./prismaModelAdapter.js";

const Team = createModelAdapter("Team", teamFields);
export default Team;
