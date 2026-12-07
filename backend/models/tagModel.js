import "./modelConfig.js";
import { tagFields } from "./modelConfig.js";
import { createModelAdapter } from "./prismaModelAdapter.js";

const Tag = createModelAdapter("Tag", tagFields);
export default Tag;
