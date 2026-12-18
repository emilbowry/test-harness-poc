import CONFIG_SOURCE from "../../../config.json" with { type: "json" };
import type { TConfigJson } from "./settings.types.js";

const CONFIG: TConfigJson = CONFIG_SOURCE;

export { CONFIG };
