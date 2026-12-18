<!-- # Plan: Refactor Type-Based Lints into 7 Canonical Rules

## Context

The 8 existing type-based lint rules need to be refactored into exactly 7 rules matching the code blocks in `LINT_PRINCIPLES.ts`. Rules are split into two groups based on our discussion:

- **Grammar (1-4)**: formation rules for individual type declarations (AST-level)
- **Graph (5-7)**: cardinality/relationship invariants requiring the type checker

`no-single-field-type` is redundant — its object literal detection is absorbed into `restricted-structure`. Old files are kept alongside new ones.

## Rule Mapping

| # | Block | New Name | Source Rule(s) | Folder |
|---|-------|----------|---------------|--------|
| 1 | Block 1 | `no-type-aliasing` | `no-direct-type-alias` | `grammar/` |
| 2 | Block 2 | `no-isomorphic-types` | `no-isomorphic-types` | `grammar/` |
| 3 | Block 3 | `restricted-structure` | `valid-container-type` + object literal check from `no-single-field-type` | `grammar/` |
| 4 | Block 4 | `no-nested-types` | `max-type-nesting` | `grammar/` |
| 5 | Block 5 | `pidgeon-hole` | `finite-domain-return-widening` | `graph/` |
| 6 | Block 6 | `fibre-coherence` | `fibre-coherence` | `graph/` |
| 7 | Block 7 | `unify-natural-transformations` | `cardinality-iso-type-families` | `graph/` |

## Shared Changes (Step 0) — Do First

### 0a. Add `examples` field to `TLintMeta`

**File: `lints/lints.types.ts`**
- Add `"examples"` to `TLintKeys` tuple
- This automatically propagates to `TLintKey`, `TLintValue`, `TLintMeta`, and `TField`

**File: `lints/lints.ts`**
- Update `lintMetaToMsg` to include `meta.examples` in the concatenation

### 0b. Add newlines around XML tags in error output

**File: `lints/lints.ts`**
- Change `field()` from:
  ```ts
  `<${tag}>${value}</${tag}>`
  ```
  to:
  ```ts
  `\n<${tag}>\n${value}\n</${tag}>\n`
  ```
- This gives each XML tag its own line in terminal output for readability

### 0c. Commit flow
- Run `npx prettier --write lints/lints.ts lints/lints.types.ts`
- Run `npx eslint --fix lints/lints.ts lints/lints.types.ts`
- Fix any remaining errors
- Commit: "add examples field and newline formatting to lint meta"

## Execution: Rules 1-7 (Linear, One Subagent Each)

Each rule is handled by a single subagent. Linear execution so each agent can reference previous work as a pattern.

### Per-Rule Subagent Process

For each rule, the subagent:

1. **Create `.types.ts`** in target folder with all type definitions
   - Run prettier -> eslint --fix -> fix errors -> **commit**

2. **Create `.ts` implementation** in target folder
   - Copy and adapt from source rule
   - Rename rule string to new name (e.g., `"local/no-type-aliasing"`)
   - Rename messageIds as appropriate
   - Add `examples` field to `LINT_META` with relevant MUST PASS / MUST FAIL from `LINT_PRINCIPLES.ts`
   - Run prettier -> eslint --fix -> fix errors -> **commit**

3. **Final cleanup pass** if needed
   - Run prettier -> eslint --fix -> fix errors -> **commit**

**Not done**: updating `eslint.config.ts` (do not hook them up yet)

### Rule Execution Order

#### Rule 1: `no-type-aliasing` (grammar/)
- Source: `no-direct-type-alias.ts` / `.types.ts`
- Examples from Block 1: `TFailAlias`, `TFailCustomAlias`, `TFailLiteralCond` (fail); `TStringUnion`, `TPassSomeGeneric`, `TPassNamedCond` (pass)
- Straightforward rename + add examples

#### Rule 2: `no-isomorphic-types` (grammar/)
- Source: `no-isomorphic-types.ts` / `.types.ts`
- Examples from Block 2: `TFailIsoA`/`TFailIsoB`, `TFailIsoC`/`TFailIsoD` (fail); `TPassIsoA`/`TPassIsoB` (pass)
- Mostly copy + add examples

#### Rule 3: `restricted-structure` (grammar/)
- Source: `valid-container-type.ts` / `.types.ts` + object literal check from `no-single-field-type`
- Examples from Block 3: `TFailRecordA-D`, `TFailObjType`, `TFailArrayShorthand`, `TFailFunc` (fail); `TPassArray`, `TPassRecordA-D`, `TPassObjectA-B`, `TPassFunc` (pass)
- Most complex grammar rule — merges two source rules, adds function param form check
- Agent references Rules 1-2 for pattern

#### Rule 4: `no-nested-types` (grammar/)
- Source: `max-type-nesting.ts` / `.types.ts`
- Examples from Block 4: `TFailArrayA-B`, `TFailTupleA-D`, `TFailRecordF-I`, `TFailUnion`, `TFailIntersection`, `TFailNestedTernary` (fail)
- Rename + add examples
- Agent references Rules 1-3 for pattern

#### Rule 5: `pidgeon-hole` (graph/)
- Source: `finite-domain-return-widening.ts` / `.types.ts`
- Examples from Block 5: `TFailReturnString`, `TFailWiderUnion`, `TFailProduct`, `TFailProduct2` (fail); `TPassIdentity`, `TPassExtract`, `TPassProduct` (pass)
- Rename + add examples. First graph rule.

#### Rule 6: `fibre-coherence` (graph/)
- Source: `fibre-coherence.ts` / `.types.ts`
- Examples from Block 6: `TFailMapAnimals`/`TFailUnMapAnimals`, `TFailMapOtherFruit`/`TFailUnMapOtherFruit` (fail); `TPassMapFruit`/`TPassUnMapFruit`, `TPassAnimalsToBucket` (pass)
- Mostly copy + add examples

#### Rule 7: `unify-natural-transformations` (graph/)
- Source: `cardinality-iso-type-families.ts` / `.types.ts`
- Examples from Block 7: `TFailLabel`, `TFailIcon`, `TFailIconAlt` (fail); `TFlags`, `TFlagsObj`, unified iteration pattern (pass)
- Most complex graph rule. Agent references Rules 5-6 for pattern.

## Verification

After all 7 rules are created:
- Each rule file should pass `npx prettier --check` and `npx eslint` with zero errors
- Each rule should have all 7 LINT_META fields (flags, fix, pitfalls, avoid, related, philosophy, examples)
- Error messages should show newlines before/after XML tags
- Old files remain untouched in `lints/type-based/`
- New files live in `lints/type-based/grammar/` and `lints/type-based/graph/`
- `eslint.config.ts` is NOT modified -->

I perhaps want to add into fibre-coherence a slight corollary about conditional types, in my head they should be invertible. However I struggle finding a “principled” motivation, rather my preference is currently emergent.

1. `extends` when refining **some** unions can become arbitrarily nested with further and further refinements. Often it is more elegant and general to iterate over some tuple of the union see: `LINT_PRINCIPLES.md:TFlagsTuple` and `LINT_PRINCIPLES.md:TIterateUtilStatus`
    1. I am unsure if this **in general** is true for all union types. I suppose it is true for all open sets. But suppose we could reasonably define `boolean` as a union, which is closed. I guess this depends on how boolean is defined. In addition, we may chose to increase the size of a union at any time. This degenerates in effect to not assuming the Law of the Excluded Middle. Meaning the only principled way to select over some union is to iterate.
    2. There are valid closed judgements even over unions, consider:

```ts
type TSomeUnion = “A”|”B”|”X”
type TOtherUnion = “C”|”D”|”Y”
type TCombinedUnion = TSomeUnion|TOtherUnion
type TInvolved<T extends TCombinedUnion> =  T&TSomeUnion extends T?TSomeUnion:TOtherUnion&T
```

This seems far more principled, there are no literals in the expression which I like. But the evaluation over `TOtherUnion` seems arbitrary. I cant express why an expression of this form shouldnt return

```ts
type TInvolved<T extends TCombinedUnion> = T & TSomeUnion extends T
    ? TSomeUnion
    : TCombinedUnion & T;
```

This feels far more principled, but I am very sure this degenerates into expressions based off `|` and `&`

2. There are “structural” closed types, consider some number. We can construct some type:

```ts
type TIsNegative<T extends number> = `${T}` extends `-${number}` ? true : false;
```

This seems non-trivial to lint, even though the type system is expressive enough to evaluate it.
This also is somewhat an open sent, just with some refinement, and my mathematical knowledge is probably too immature to think of how we define this. 3. There are valid union evaluations that are always disjoint, however we cannot **prove** that the definition is correct and immutable. We are fallible, most my lints are provable, consider:

```typescript
type TTypeUnion = string | number;
type TSomeEvaluation<T extends TTypeUnion> = T extends string ? string : number;
```

This is invertable, and the judgement remains identical:

```typescript
type TTypeUnion = string | number;
type TSomeEvaluation<T extends TTypeUnion> = T extends number ? number : string;
```

However we can equally just do:

```typescript
type TSomeEvaluation<T extends TTypeUnion> = T & TTypeUnion;
```

So my final thought is we may have a strict way of defining valid conditional types, **iff** they are defined generically over the condition, this way we can somewhat recursively define them, meaning they can be arbitrarily extended.
Consider the case again:

```typescript
type TSomeUnion = “A”|”B”|”X”
type TOtherUnion = “C”|”D”|”Y”
type TCombinedUnion = TSomeUnion|TOtherUnion
type TInvolved<T, U extends TCombinedUnion> =  T&TSomeUnion extends T?TSomeUnion:TOtherUnion&T
```

The reason it escapes algebraic reduction is that & and | operate on the types themselves (forming meets and joins in the lattice), while the dual extends is a meta-level query about lattice position. It's asking "where does T sit?" not "combine T with something." Structural operations can't reflect on the structure of the lattice they inhabit. Can this be deduced.

There are only two cases ive found so far that necessarily need extends, using `infer` and:

```
type GetReturn<T> = T extends (...args: any[]) => infer R ? R : never;
```

```
type IsExactlyString<T> = T extends string
  ? (string extends T ? true : false)
  : false;
```

both dont assume lem

So our rules to be purely constructive are:

1. Ban all union types from being involved in conditional types, since these can be composed from | and & or mappings, we assume they represent an open set. This do not violate lem, since conveniantly not isnt defined in ts.
2. Ban default generic variables
3. Ensure that any conditional type, constructs of type variables.
    - I think this is identical to the condition that we exclude any flat types or type aliases. This allows for constructs like, our absolute value
    - i think we also add conditions as a nesting level

```ts
type TAbsoluteValue<T extends number> = `${T}` extends `-${infer U}` ? U : T; //idk

type MinusPrefix<T extends number> = `-${T}`;
type StringNumber<T extends number> = `${T}`;
// seems more "moraally correct", perhaps we need to add literals to "no-nested-types"
type TAbsoluteValueAlt<T extends number> =
    StringNumber<T> extends MinusPrefix<infer U extends number> ? U : T;

// seems more morally correct, fits our nesting lint but idk seems like overkill. ig if this doesnt clash and is better ill do this
type TConstructTuple<T extends unknown, U extends unknown[]> = [T, ...U];
type TIterateUtilStatus<T extends unknown, U extends Array<unknown>> =
    U extends TConstructTuple<infer V, infer W>
        ? TInnerIterate<T, W, V>
        : never;

type TInnerIterate<
    T extends unknown,
    U extends Array<unknown>,
    V extends unknown,
> = T extends V ? V : TIterateUtilStatus<T, U>;
```
