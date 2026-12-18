// OVERVIEW 2.2.3.2 — fibre-coherence
// Rule: local/fibre-coherence

// === Shared helper types ===

type TAnimals = "cat" | "dog" | "fish";
type TSize = "small" | "large";
type TClass = "mammal" | "fish" | "bird";

type TFruit = "apple" | "banana" | "cherry";
type TColor = "red" | "yellow" | "dark_red";

// Indirect type reference (Fix 6 gap)
type TAnimalsRef = TAnimals;
type TSizeRef = TSize;

// === FAIL: mismatched cardinalities (fibreCoherence) ===

type TFailMapAnimals = (...args: [TAnimals]) => TSize;
type TFailUnMapAnimals = (...args: [TSize]) => TAnimals;

// Fix 6: type-ref domain — countMembers should resolve through TAnimalsRef
type TFailMapAnimalsRef = (...args: [TAnimalsRef]) => TSizeRef;
type TFailUnMapAnimalsRef = (...args: [TSizeRef]) => TAnimalsRef;

// === PASS: matching cardinalities or no inverse ===

type TPassMapFruit = (...args: [TFruit]) => TColor;
type TPassUnMapFruit = (...args: [TColor]) => TFruit;

type TPassAnimalsToBucket = (...args: [TAnimals]) => TClass;

export type {
    TAnimals,
    TSize,
    TClass,
    TFruit,
    TColor,
    TAnimalsRef,
    TSizeRef,
    TFailMapAnimals,
    TFailUnMapAnimals,
    TFailMapAnimalsRef,
    TFailUnMapAnimalsRef,
    TPassMapFruit,
    TPassUnMapFruit,
    TPassAnimalsToBucket,
};
