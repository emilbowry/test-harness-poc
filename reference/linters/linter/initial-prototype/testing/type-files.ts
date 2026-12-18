// 2.3.2 — types-in-type-files
// Rule: local/types-in-type-files

// === FAIL: type in non-type file (typesInTypeFiles) ===

type TBadLocation = string | number;

const passValue: number = 42;

export { passValue };
export type { TBadLocation };
