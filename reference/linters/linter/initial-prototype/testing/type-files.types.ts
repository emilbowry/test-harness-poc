// 2.3.2 — types-in-type-files
// Rule: local/types-in-type-files

// === PASS: type in .types.ts file ===

type TGoodLocation = string | number;

export type { TGoodLocation };
