# 1. Formatting and Lint Project

## 1.1. Current Procedure

The following commands are ran:

1. `prettier --write <path>`
2. `eslint --fix <path>`

# 2. Lints

## 2.1. General

### 2.1.1. ESLints

#### 2.1.1.1 indent

> Forces code to be readable, and increases line length

#### 2.1.1.2 max-len

> If a line is too long, the expression is too complex. Restructure it.

#### 2.1.1.3 max-lines-per-function

> If a function is too long, it does too much. Decompose it.

#### 2.1.1.4 complexity

> If the branching is too deep, the logic is too tangled. Simplify it.

#### 2.1.1.5 arrow-body-style

> If the body is a single expression, drop the braces. The return is implicit — no ceremony, no extra return statement to satisfy restrict-return-count.

#### 2.1.1.6 func-style

> `const f = () => ...` over `function f() { ... }`. Expression form is a binding, not a declaration — it's a value assigned to a typed name. No hoisting, no `this`, no ambiguity.

#### 2.1.1.7 prefer-arrow-callback

> Eliminates `this`-binding ambiguity. One function form, no surprises.

#### 2.1.1.8 id-length

> If you can't name it in 3 characters, you don't understand it. If you need more than that, the name should say what it is.

#### 2.1.1.9 no-warning-comments

> If the formatter can't handle it, the code structure is wrong. Fix the code, not the formatter.

#### 2.1.1.10 eslint-comments/no-use

> No silencing lints. If a rule fires, the code is wrong. Fix it.

#### 2.1.1.11 ban-ts-comment

> No bypassing the type checker. If the types don't work, the code is wrong.

#### 2.1.1.12 ban-tslint-comment

> Legacy suppression comments. Same principle as above.

#### 2.1.1.13 no-deprecated

> Deprecated APIs are dead branches. Don't build on them.

##### 2.1.1.14 no-restricted-syntax: no-inline-exports

> Inline exports scatter the module's public surface across the file. Grouped exports make the interface explicit and auditable in one place.

### 2.1.2. Custom Lints

#### 2.1.2.1. max-indentations

> Bounds structural complexity per generation. Shallow code is locally verifiable — each function readable in one pass without holding nesting context.

#### 2.1.2.2. restrict-return-count

> Single return = total arrow. One input path, one output path, both visible in the type signature. The implementation is determined by the type, not by which branch executes.

#### 2.1.2.3. no-nested-functions

> Every closure is mechanically eliminable by lifting free variables into parameters (lambda lifting). Flat typed arrows with explicit params — the signature is the specification.
> **Failing Examples**

- nested function (cleanly extractable)
- nested function (closure case extractable)

**Passing Examples**

- clean extraction
- lambda lifting
- church lambdas

## 2.2. Type-Correctness

### 2.2.1. Semantics

#### 2.2.1.1 consistent-generic-constructors

> Generic info belongs on the type annotation, not the constructor call. The type is the declaration of intent.

#### 2.2.1.2 prefer-function-type

> If a type has a single call signature, it's a function. Don't dress it up as something else.

#### 2.2.1.3 array-type

> `Array<T>` is an explicit container. `T[]` hides the functor. Use the generic form.

#### 2.2.1.4 consistent-type-assertions

> Assertions are escape hatches. Object literal assertions bypass excess property checking — if the type doesn't match, fix the type.

#### 2.2.1.5 consistent-type-imports

> Types are erased at runtime. Make that boundary explicit at the import site.

#### 2.2.1.6 naming-convention

> Type parameters are universally quantified. The `T` prefix makes quantification visible.

#### 2.2.1.7 no-duplicate-type-constituents

> `A | A` is `A`. Duplicates signal a misunderstanding of the union.

#### 2.2.1.8 method-signature-style

> Method shorthand is bivariant. Property form preserves variance. Soundness matters.

#### 2.2.1.9 explicit-function-return-type

> The return type is the contract. Inference hides the contract — make it explicit.

#### 2.2.1.10 consistent-type-exports

> Same as type-imports. Separate the type and value export namespaces.

#### 2.2.1.11 consistent-type-definitions

> `type` over `interface`. Types are closed, interfaces are open (declaration merging). Closed forms are predictable.

#### 2.2.1.12 no-explicit-any

> `any` is a hole in the type graph. It breaks every guarantee downstream.

#### 2.2.1.13 no-redundant-type-constituents

> `string | "a"` is just `string`. Redundancy signals confusion about the type lattice.

#### 2.2.1.14 no-unnecessary-condition

> If the types already prove the branch is dead, it's dead code. Trust the types.

#### 2.2.1.15 typedef

> Every binding gets a type annotation. No implicit types — make the structure visible.

#### 2.2.1.16 no-unsafe-type-assertion

> An unsound `as` is a lie the compiler believes. If the assertion isn't safe, the types are wrong.

#### 2.2.1.17 no-confusing-void-expression

> `void` is the unit type. Don't use it in value position.

#### 2.2.1.18 no-restricted-syntax (type)

##### 2.2.1.18.1 no-type-predicates

> Type predicates (`is`) are runtime assertions the compiler blindly trusts. They break soundness.

##### 2.2.1.18.2 no-partial

> Partiality sprays optionality everywhere. Use total types.

##### 2.2.1.18.3 no-optional-fields

> Optional fields are implicit `| undefined`. Make the union explicit.

##### 2.2.1.18.4 no-map

> `Map.get` returns `T | undefined` — partial by definition. Use Record with proven domain.

##### 2.2.1.18.5 no-named-tuple-members

> Tuples are positional. Named members blur the line with objects. Keep them distinct.

### 2.2.2. Grammar

#### 2.2.2.1 no-type-aliasing

> A direct alias adds a name but no structure. It's not a transformation, just indirection. If you're naming something, you should be constructing something — a union, a generic, a mapping. An alias that doesn't transform is a redundant node in the type graph.

**Failing Examples**

```ts
type TFailAlias = string;
type TFailCustomAlias = TFailAlias;
type TFailLiteralCond<T extends TStringUnion> = T extends "a" ? "yes" : "no";
```

**Passing Examples**

```ts
type TStringUnion = "a" | "b" | "c";
type TPassSomeGeneric<T extends string> = Capitalize<T>;
type TPassNamedCond<T extends TStringUnion> = T extends TTarget ? "yes" : "no";
```

#### 2.2.2.2 no-isomorphic-types

> Two structurally identical types are the same object in the category. Two names for the same structure means duplicate nodes. Either unify them or make them actually differ.

**Failing Examples**

```ts
type TFailIsoA = "x" | "y";
type TFailIsoB = "x" | "y";

type TFailIsoC = [string, number];
type TFailIsoD = [string, number];
```

**Passing Examples**

```ts
type TPassIsoA = "x" | "y";
type TPassIsoB = "x" | "z";

type TPassIsoC = [string, number];
type TPassIsoD = [number, string];
```

#### 2.2.2.3 restricted-structure

> Unabstracted structure. `{ id: string; rank: number }` is an anonymous product — name it. `Record<string, string>` with no parameterisation is a constant — there's no morphism, just a blob. `string[]` hides the container. Named function params hide the tuple. Every structure should be a first-class node in the graph.

**Failing Examples**

```ts
type TFailRecordA = Record<string, string>;
type TFailRecordD<T extends string> = Record<T, T>;
type TFailObjType = { id: string; rank: number };
type TFailFunc = (a: string, b: number) => void;
```

**Passing Examples**

```ts
type TPassRecordB<T extends string> = Record<T, TMutateString<T>>;
type TPassObjectA = { [K in TPassLiteralUnion]: TMutateString<K> };
type TPassFuncArgs = [string, number];
type TPassFunc = (...args: TPassFuncArgs) => void;
```

#### 2.2.2.4 no-nested-types

> Nested containers increase depth without adding meaning. `Array<Array<T>>` is two levels of structure collapsed into one declaration. Conditional types count as a nesting level — inline structure within a conditional must be named. Each level should be its own node. Nesting is complexity that should be decomposed.

**Failing Examples**

```ts
type TFailArrayA = Array<Array<number>>;
type TFailTupleA = [number, [string, boolean]];
type TFailRecordF = Record<
    TStringUnion,
    Record<TStringUnion, TMutateString<TStringUnion>>
>;
type TFailUnion = number | { [K in TPassLiteralUnion]: TMutateString<K> };
type TFailNestedTernary<T extends TStringUnion> = T extends "a"
    ? "x"
    : T extends "b"
      ? "y"
      : "z";
type TFailCondInline<T extends number> =
    `${T}` extends `-${infer U extends number}` ? U : T;

type TFailAlgebraic<T extends string | number> = T & (string | number);
```

**Passing Examples**

```ts
type TInnerArray = Array<number>;
type TPassArrayA = Array<TInnerArray>;

type TInnerTuple = [string, boolean];
type TPassTupleA = [number, TInnerTuple];

type MinusPrefix<T extends number> = `-${T}`;
type StringNumber<T extends number> = `${T}`;
type TPassAbsoluteValue<T extends number> =
    StringNumber<T> extends MinusPrefix<infer U extends number> ? U : T;
```

### 2.2.3. Graph

#### 2.2.3.1 pigeon-hole

> If the return type has more inhabitants than the domain can distinguish, the signature is lying about what the function can produce. Pigeonhole principle — if the codomain is larger than the image, outputs are unreachable or the function is lossy in a way the types don't account for.

**Failing Examples**

```ts
type TFailReturnString<T extends TSomeUnion> = (...args: [T]) => string;
type TFailWiderUnion<T extends TSomeUnion> = (
    ...args: [T]
) => TValidChars<TSomeUnion>;
type TFailProduct<T extends TSomeUnion, U extends TBool> = (
    ...args: [T, U]
) => TValidChars<TSomeUnion>;
```

**Passing Examples**

```ts
type TPassIdentity<T extends TSomeUnion> = (...args: [T]) => T;
type TPassExtract<T extends TSomeUnion> = (...args: [T]) => TExtractChar<T>;
type TPassProduct<T extends TSomeUnion, U extends TBool> = (
    ...args: [T, U]
) => TExtractChar<T> | TBool | "x";
```

#### 2.2.3.2 fibre-coherence

> The fibre (preimage) of each output point must be coherent. If `f: A → B` is surjective but `f⁻¹: B → A` can't recover a unique preimage, the mapping is lossy and the inverse doesn't exist — yet both are declared. If fibres don't cohere, the pair of morphisms is inconsistent.

**Failing Examples**

```ts
type TFailMapAnimals = (...args: [TAnimals]) => TSize;
type TFailUnMapAnimals = (...args: [TSize]) => TAnimals;

type TFailMapOtherFruit = (...args: [TOtherFruit]) => TOtherFruitColors;
type TFailUnMapOtherFruit = (...args: [TOtherFruitColors]) => TOtherFruit;
```

**Passing Examples**

```ts
type TPassMapFruit = (...args: [TFruit]) => TColor;
type TPassUnMapFruit = (...args: [TColor]) => TFruit;

type TPassAnimalsToBucket = (...args: [TAnimals]) => TClass;
```

#### 2.2.3.3 unify-natural-transformations

> If two type-level functions branch on the same domain with the same conditional structure, they're parallel natural transformations. Same morphism shape, different codomains. Unify them into a single dispatch so the branching structure exists once and composes.

**Failing Examples**

```ts
type TFailLabel<T extends TStatus> = T extends "active" ? "on" : "off";
type TFailIcon<T extends TStatus> = T extends "active" ? "sun" : "moon";
type TFailIconAlt<T extends Capitalize<TStatus>> = T extends "Active"
    ? "sun"
    : "moon";
```

**Passing Examples**

```ts
type TFlags<
    T extends TStatus = TStatus,
    U extends TViews = TViews,
> = TUtilView<U> & TUtilStatus<T>;
type TPassFlag = TFlags<"disabled">;
type TPassFlag2 = TFlags;
```

#### 2.2.3.4 constructive-elimination

> `&` and `|` compute within the type lattice (meets and joins); `extends` queries the lattice from outside — a meta-level judgment about position that cannot be expressed algebraically. The two irreducible uses are structural projection (`infer`) and order reflection (bidirectional `extends`). To remain constructive: (1) unions are assumed open — no case-splitting, use iteration or algebraic operations; (2) every term in a conditional must trace to a type variable or `infer` binding — no flat types, no external aliases; (3) default generic parameters are banned — no implicit content.

**Failing Examples**

```ts
// Case-splitting on union-constrained param — assumes closed set (LEM) & uniqueness

type TUnionA = "t" | "u" | "v";
type TUnionB = "w" | "x" | "y";
type TJoin = TUnionA | TUnionB;
type TFailUnionCond<T extends TJoin> = T extends TUnionA ? true : false;

// Default params smuggle implicit content past type-var restriction
type TFailDefault<
    T extends number,
    U extends true = true,
    V extends false = false,
> = `${T}` extends `-${infer W}` ? U : V;

// Flat type in branch — boolean has no type-variable ancestry
type TFailFlat<T extends number> =
    StringNumber<T> extends MinusPrefix<infer U> ? U : boolean;
```

**Passing Examples**

```ts
type TUnionA = "t" | "u" | "v";
type TPassUnionCondition<T extends TUnionA> = T & TUnionA;

// Algebraic equivalent — & computes the same result without a conditional
type TTypeUnion = string | number;
type TPassAlgebraic<T extends TTypeUnion> = T & TTypeUnion;

// Structural decomposition — only type vars, compositions, never
type MinusPrefix<T extends number> = `-${T}`;
type StringNumber<T extends number> = `${T}`;
type TAbsoluteValue<T extends number> =
    StringNumber<T> extends MinusPrefix<infer U extends number> ? U : T;

// Iteration over union via tuple — structural elimination, not case-splitting

type TUnionA = "t" | "u" | "v";
type TUnionB = "w" | "x" | "y";
type TTuple = [TUnionA, TUnionB];
type TConstructTuple<T extends unknown, U extends Array<unknown>> = [T, ...U];
type TIterateUtilStatus<T extends unknown, U extends Array<unknown>> =
    U extends TConstructTuple<infer V, infer W>
        ? TInnerIterate<T, W, V>
        : never;
type TInnerIterate<
    T extends unknown,
    U extends Array<unknown>,
    V extends unknown,
> = T extends V ? V : TIterateUtilStatus<T, U>;

type TExample = TIterateUtilStatus<"t", TTuple>;

// Mapping over union — mapped types, not conditionals
type TXMLKeys = "opening" | "body" | "role" | "instruction" | "related";
type TXMLValue<T extends TXMLKeys> = `<${T}>${string}</${T}>`;
type TXMLMap = { [K in TXMLKeys]: TXMLValue<K> };
```

## 2.3. Type-Implementation Interface

### 2.3.1. defined-literals

> If the implementation fixes values that the type leaves unconstrained, the type is strictly wider than its image — it claims inhabitants the implementation can never produce. Fixed literals, positions, and structure in the implementation are constraints that belong in the type. The tightest faithful type is the specification; a wider type is a lossy contract that creates phantom paths downstream.

**Failing Examples**

```typescript
const enum Enum1 {
    a = "some_string",
}
const FailEnum1: string = Enum1["a"];

const a: string = `hello_world`;

type TArgsA = [string, string];
type TFailJoin = (...args: TArgsA) => string;
const failA: TFailJoin = (a, b) => a + "_" + b;

type TArgsB = [number, number];
type TFailFunctionB = (...args: TArgsB) => Array<number>;
const failB: TFailFunctionB = (a, b) => [a, 1, 1, b];

type TFailFunctionC = (...args: TArgsB) => [number, number, number, number];
const failC: TFailFunctionC = (a, b) => [a, 1, 1, b];

type TFailFunctionD = (...args: TArgsB) => [number, number, number, number];
const failD: TFailFunctionD = (a, b) => [a, b, b, a];
```

**Passing Examples**

```typescript
const PassEnum1: "some_string" = Enum1["a"];

type THelloWorld = `hello_world`;
const a: THelloWorld = `hello_world`;

type TArgsA = [string, string];
type TPassJoin = (...args: TArgsA) => `${string}_${string}`;
const passA: TPassJoin = (a, b) => a + "_" + b;

type TArgsB<TNum1 extends number, TNum2 extends number> = [TNum1, TNum2];
type TPassFunctionB<TNum1 extends number, TNum2 extends number> = (
    ...args: TArgsB<TNum1, TNum2>
) => [TNum1, 1, 1, TNum2];
const passB: TPassFunctionB<number, number> = (a, b) => [a, 1, 1, b];

type TPassFunctionD<TNum1 extends number, TNum2 extends number> = (
    ...args: TArgsB<TNum1, TNum2>
) => [TNum1, TNum2, TNum2, TNum1];
const passD: TPassFunctionD<number, number> = (a, b) => [a, b, b, a];
```

### 2.3.2. type-files

> Types are specifications, code is implementation. Separating them enforces the boundary between design and execution.

### 2.3.3. no-bind

> `bind` creates an implicit closure with hidden partial application. Use explicit closures — the captured variables are visible in the signature.

### 2.3.4. no-restricted-syntax: no-try-catch

> Exceptions are invisible control flow — they bypass the return type. Use Result types so the error path is in the signature.

### 2.3.5. no-restricted-syntax: no-switch

> Switch is an untyped dispatch with fallthrough semantics. Use Record dispatch for total mappings or try-dispatch for partial lookups — both are type-checked.
