import VAULT_SOURCE from "../../../vault.json" with { type: "json" };
import type { TVaultJson } from "./auth.types.js";

const VAULT: TVaultJson = VAULT_SOURCE;

export { VAULT };
