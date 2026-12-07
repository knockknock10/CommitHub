import "./modelConfig.js";
import { releaseFields } from "./modelConfig.js";
import { createModelAdapter } from "./prismaModelAdapter.js";

const Release = createModelAdapter("Release", releaseFields);
export default Release;
