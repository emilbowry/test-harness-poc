/* 
    Code Block: 1
    Rule: no-type-aliasing
*/
// **MUST FAIL**
type TFailAlias = string;
type TFailCustomAlias = TFailAlias;

// **MUST PASS**
// Utility type
type TStringUnion = "a" | "b" | "c";
type TPassSomeGeneric<T extends string> = Capitalize<T>;

// Edge case to verify passing
type TRefinedGeneric = TPassSomeGeneric<"x">;
type TOtherRefinedGeneric = TPassSomeGeneric<TStringUnion>;

// Example of Literals
// Utility type
type TIdString<T extends string> = `id_${T}`;

type TPassLiteralA = TIdString<"x">;
type TPassLiteralUnion = TPassLiteralA | TIdString<TStringUnion>;

// **MUST FAIL** — literal in conditional extends is an inline alias
type TFailLiteralCond<T extends TStringUnion> = T extends "a" ? "yes" : "no";

// **MUST PASS** — condition references a named type, not a literal
type TTarget = "a";
type TPassNamedCond<T extends TStringUnion> = T extends TTarget ? "yes" : "no";
/*
    Code Block: 2
    Rule: no-isomorphic-types
*/
// **MUST FAIL**
type TFailIsoA = "x" | "y";
type TFailIsoB = "x" | "y";

type TFailIsoC = [string, number];
type TFailIsoD = [string, number];

// **MUST PASS**
type TPassIsoA = "x" | "y";
type TPassIsoB = "x" | "z";

type TPassIsoC = [string, number];
type TPassIsoD = [number, string];
/*
    Code Block: 3
    Rule: restricted-structure
*/
// **MUST FAIL**
type TFailRecordA = Record<string, string>;
type TFailRecordB<T extends string> = Record<T, string>;
type TFailRecordC<T extends string> = Record<string, T>;
type TFailRecordD<T extends string> = Record<T, T>;

type TFailObjType = {
    id: string;
    rank: number;
};
type TFailArrayShorthand = string[];

// **MUST PASS**  (Array<T> syntax is valid)
type TPassArray = Array<string>;

type TMutateString<T extends string> = `${Uppercase<T>}_${Lowercase<T>}`;
type TPassRecordA = Record<TStringUnion, TMutateString<TStringUnion>>;
type TPassRecordB<T extends string> = Record<T, TMutateString<T>>;
type TPassRecordC<
    T extends string,
    U extends TStringUnion,
    V extends TMutateString<U>,
> = Record<T, V>;
type TPassRecordD<
    T extends string,
    U extends TStringUnion,
    V extends TMutateString<U>,
> = Record<T, TIdString<V>>;
type TPassObjectA = { [K in TPassLiteralUnion]: TMutateString<K> };
type TPassObjectB<T extends string> = { [K in T]: TMutateString<K> };

// **MUST FAIL** — named parameters hide structure
type TFailFunc = (a: string, b: number) => void;

// **MUST PASS** — rest tuple form
type TPassFuncArgs = [string, number];
type TPassFunc = (...args: TPassFuncArgs) => void;
/*
    Code Block: 4
    Rule: no-nested-types
*/
type TFailArrayA = Array<Array<number>>;
type TFailArrayB<T extends number> = Array<Array<T>>;

type TFailTupleA = [number, [string, boolean]];
type TFailTupleB<T extends number> = [T, [T, T]];
type TFailTupleC<T extends number> = [boolean, [T, T]];
type TFailTupleD<T extends number> = [boolean, [T, string]];

type TFailRecordF = Record<
    TStringUnion,
    Record<TStringUnion, TMutateString<TStringUnion>>
>;
type TFailRecordG<T extends string> = Record<
    T,
    Record<TStringUnion, TMutateString<TStringUnion>>
>;
type TFailRecordH<T extends string> = Record<
    T,
    Record<TStringUnion, TMutateString<TStringUnion>>
>;
type TFailRecordI<T extends TStringUnion> = Record<
    T,
    Record<TIdString<T>, TMutateString<TIdString<T>>>
>;
// Fill out other cases for record

// Fill out other cases for Object Literal Types

// Combinations in union
type TFailUnion = number | { [K in TPassLiteralUnion]: TMutateString<K> };
type TFailIntersection = number & {
    [K in TPassLiteralUnion]: TMutateString<K>;
};

// **MUST FAIL** — nested ternaries
type TFailNestedTernary<T extends TStringUnion> = T extends "a"
    ? "x"
    : T extends "b"
      ? "y"
      : "z";

/*
    Code Block: 5
    Rule: pidgeon-hole
*/
type TSomeUnion = "string_a" | "string_b" | "string_c";

type TSharedChars = "i" | "d" | "_" | "a" | "b" | "c" | "x";

type TExtractChar<T extends TSomeUnion> = T extends `string_${infer U}`
    ? U
    : never;
type TBool = "true" | "false";
type TValidChars<T extends TSomeUnion> = TSharedChars | TExtractChar<T>;

type TFailReturnString<T extends TSomeUnion> = (...args: [T]) => string;

type TFailWiderUnion<T extends TSomeUnion> = (
    ...args: [T]
) => TValidChars<TSomeUnion>;
type TFailProduct<T extends TSomeUnion, U extends TBool> = (
    ...args: [T, U]
) => TValidChars<TSomeUnion>;
type TOtherUnion = "string_b" | "string_c" | "string_d";
type TNumeralUnion = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
type TFailProduct2<T extends TSomeUnion | TOtherUnion, U extends boolean> = (
    ...args: [T, U]
) => TNumeralUnion;

type TPassIdentity<T extends TSomeUnion> = (...args: [T]) => T;
type TPassExtract<T extends TSomeUnion> = (...args: [T]) => TExtractChar<T>;
type TPassProduct<T extends TSomeUnion, U extends TBool> = (
    ...args: [T, U]
) => TExtractChar<T> | TBool | "x";

/*
    Code Block: 6
    Rule: fibre-coherence
*/
type TAnimals = "monkey" | "mouse" | "frog";
type TFruit = "lemon" | "apple";
type TVehical = "car";
type TSize = "small" | "large";
type TColor = "yellow" | "green";
type TOtherFruit = "fig" | "pepper";
type TPepperColours = "yellow" | "green" | "red";
type TOtherFruitColors = "purple" | TPepperColours;
type TClass = "mammal" | "amphibian";

type TFailMapAnimals = (...args: [TAnimals]) => TSize;
type TFailUnMapAnimals = (...args: [TSize]) => TAnimals;

// very sure this should fail
type TFailMapOtherFruit = (...args: [TOtherFruit]) => TOtherFruitColors;
type TFailUnMapOtherFruit = (...args: [TOtherFruitColors]) => TOtherFruit;

type TPassMapFruit = (...args: [TFruit]) => TColor;
type TPassUnMapFruit = (...args: [TColor]) => TFruit;

type TPassAnimalsToBucket = (...args: [TAnimals]) => TClass;
// no inverse case

/* 
    Code Block: 7
    Rule: unify-natural-transformations
*/

type TFailLabel<T extends TStatus> = T extends "active" ? "on" : "off";
type TFailIcon<T extends TStatus> = T extends "active" ? "sun" : "moon";
type TFailIconAlt<T extends Capitalize<TStatus>> = T extends "Active"
    ? "sun"
    : "moon";

// More verbose, but incredibly more adaptable, and closer to what the likely code representation will be
type TStatus = "active" | "inactive" | "disabled";
type TViews = "icon" | "label";
type TLabels = "on" | "off" | "locked" | "label";
type TIcons = "sun" | "moon" | "star" | "icon";
type TActiveFlags = "on" | "sun" | "active";
type TInactiveFlags = "off" | "moon" | "inactive";
type TDisabledFlags = "locked" | "star" | "disabled";
type TAllFlags = [TIcons, TLabels];
type TFlagsTuple = [TActiveFlags, TInactiveFlags, TDisabledFlags]; // this allows extension
type TIterateUtilStatus<
    T extends unknown,
    U extends Array<unknown>,
> = U extends [infer V, ...infer W] ? TInnerIterate<T, W, V> : never;
type TInnerIterate<
    T extends unknown,
    U extends Array<unknown>,
    V extends unknown,
> = T extends V ? V : TIterateUtilStatus<T, U>;
type f<t extends number> = `${number}` extends `-${number}` ? false : true;
type g = f<-1>;
type TUtilView<T extends TViews> = TIterateUtilStatus<T, TAllFlags>; //T extends TIcons ? TIcons : TLabels;
type TUtilStatus<T extends TStatus> = TIterateUtilStatus<T, TFlagsTuple>;
// type TUtilView<T extends TViews> = T extends TIcons ? TIcons : TLabels;
type TFlags<
    T extends TStatus = TStatus,
    U extends TViews = TViews,
> = TUtilView<U> & TUtilStatus<T>;
type TPassFlag = TFlags<"disabled">;
type TPassFlag2 = TFlags;

type TViewKeys<T extends TStatus, V extends TViews> = `${V}_${T}`;
type TSelectFlags<T extends TViewKeys<TStatus, TViews>> =
    T extends `${infer V extends TViews}_${infer W extends TStatus}`
        ? TUtilStatus<W> & TUtilView<V>
        : never;

type TFlagsObj<T extends TStatus = TStatus, U extends TViews = TViews> = {
    [k in TViewKeys<T, U>]: TSelectFlags<k>;
};

type TPassFlagObj = TFlagsObj<"active">;
/* 
Emergent Behaviours
*/
type Positive = number & { __brand: "positive" };
// { __brand: "positive" } flagged by max-total-depth, subsequent extraction fails restricted-structure
/* 


 Okay i think cardinality isotype demo is ugly, im thinking of rewriting the lints to first define the grammar i want, then implement. I do not want code changes but review   
  `unify-natural-transformations` I realise that if we look at `TPropagate` it is fundamentally isomorphic to TIcon and TLabeL. i think i will also                                               

*/
