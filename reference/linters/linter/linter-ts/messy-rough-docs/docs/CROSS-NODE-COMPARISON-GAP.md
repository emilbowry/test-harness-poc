---
title: "cross-node comparison — projecting an AST node to a comparable key"
date: 2026-06-17
status: RESOLVED — the comparison is expressed with a curried matcher
---
<cross-node-comparison-gap>

# Cross-Node Comparison

<summary>

## Summary

> **RESOLVED.** This document originally claimed cross-node comparison was
> unportable. That conclusion was wrong (see
> `local-post-mortems/2026-06-17-false-intractability-curried-matcher.md`): the
> curried matcher in §4 is a valid form, and it solves the problem directly. The
> route catalogue below is kept because routes 1–3 and 5 are genuinely the wrong
> tools — but §4 is the right one, not a blocked one.

Several rules must decide whether one AST node *equals* a sibling node — by
source text or by resolved-type identity. Examples:

- `valid-union` **duplicate** arm: a union constituent repeats an earlier one.
- `valid-union` **subsumed** arm: a literal constituent is already carried by a
  sibling alias reference.
- `dedupe`, `canonicalise`: structural duplicate detection across declarations.

The working shape is a curried matcher that closes over the node under test and
is applied with `siblings.some(matcher)`; the per-pair test is `getText()` /
`getStart()` for text-and-position equality, or the public boolean
`Type.isAssignableTo` for subsumption. No string-returning projection and no
internal type id are needed.

</summary>
<what-the-comparison-needs>

## What the comparison needs

The canonical shape (mirroring the reference implementations) is:

```ts
// duplicate: an earlier sibling has the same key as this node
const isLaterDuplicate = (node) => {
    const siblings = node.getParentOrThrow().forEachChildAsArray();
    const myKey = keyOf(node);
    return siblings.map(keyOf).indexOf(myKey) < siblings.indexOf(node);
};
```

`siblings.indexOf(node)` works (node identity is stable). The only unknown is
`keyOf`: a step projecting a node to a comparable value (a `string` text, or a
`number` type id). Every candidate `keyOf` is blocked below.

</what-the-comparison-needs>
<blocked-routes>

## Blocked routes (with exact diagnostics)

<route-string>

### 1. Project to the node/type text (a `string`)

```ts
type TKeyStep = (...args: TNodeArg<INode>) => string;
```

- `lint`: `[T8] unquantified arrow alias erases its flow correlation`.

`string` is the flow axis (the phantom path is `TPath extends string`), so a
step returning a bare `string` is read as erasing flow correlation. A `number`
return (e.g. `getStart()`) is accepted; `string` is not.

</route-string>
<route-boundary-string>

### 2. Project to a boundary-wrapped string

```ts
// in *.interfaces.ts
interface IText extends String {}
// in *.types.ts
type TKeyStep = (...args: TNodeArg<INode>) => IText;
```

- `lint`: `[T8] unquantified arrow alias erases its flow correlation`.

Wrapping the foreign `String` at the boundary (the mechanism that makes
`interface INode extends Node {}` legal) does **not** clear the return-position
T8: the check resolves `IText` back through `String` and still flags it.

</route-boundary-string>
<route-type-id>

### 3. Project to the resolved-type numeric id (a `number`)

```ts
const keyOf = (...args) => args[0].getType().compilerType.id;
```

- `lint`: clean.
- `check`: `TS2339: Property 'id' does not exist on type 'Type'`.

The TypeScript compiler stamps every `Type` object with a unique numeric `id`
at creation (used internally for identity and caching). The property genuinely
exists at runtime, so the rule *works* when executed — but `id` is marked
`@internal` and stripped from the public `typescript` `.d.ts` that `ts-morph`
bundles and surfaces as `compilerType: ts.Type`. There is no public,
typecheck-clean numeric type identity.

Bridging the type/runtime gap is itself blocked:

- `(x satisfies { id: number }).id` → `TS1360` (`Type` not assignable to
  `{ id: number }`, `id` missing) plus `TS2339`. `satisfies` checks *against*
  the public contract, which lacks `id`, so it cannot reinterpret the value.
  (The inline `{ id: number }` is also `F-T` anonymous-object.)
- `x as ts.Type & { id: number }` → the `as` assertion is banned (it is the
  widening-assertion `F-E` form).
- `// @ts-expect-error` → banned by `@typescript-eslint/ban-ts-comment`.

</route-type-id>
<route-curried-matcher>

### 4. Compare with a curried matcher — THE ANSWER

```ts
type TMatchStep = (...args: TNodeArg<INode>) => TIsNodeStep;
const sameKey = (...args) => (...inner) => inner[0]... === args[0]...;
```

- `lint`: **clean**. `check`: **clean**.

This form is **valid**, and it solves the problem. (It was once mis-recorded as
`F-T composite codomain` from a mis-attributed multi-line probe line; on its own
line it produces no finding.) The inner arrow is in *return* position — the
sanctioned closure shape — not in argument position, so it is not a stray nested
arrow. `siblings.some(sameKey(node))` is exactly how the comparison is written:

```ts
const earlierSameText: TMatchStep = (...args) =>
    (...inner) =>
        inner[0].getStart() < args[0].getStart() &&
        inner[0].getText() === args[0].getText();

const isLaterDuplicate: TIsNodeStep = (...args) => {
    const siblings: Array<INode> = args[0]
        .getParentOrThrow()
        .forEachChildAsArray();
    const matcher: TIsNodeStep = earlierSameText(args[0]);
    return siblings.some(matcher);
};
```

</route-curried-matcher>
<route-inline-closure>

### 5. Inline closure callback

```ts
siblings.map((d) => d.getText());
```

- `lint`: `F-E` (a stray nested arrow / anonymous morphism).

Inline arrow callbacks are banned, so the projection callback cannot be an
anonymous closure; it must be a named step — which lands back on routes 1–3.

</route-inline-closure>
</blocked-routes>
<the-near-miss>

## The near miss: the named collector shape

The one return shape that passes for non-scalar data is the core collector:

```ts
type TTextBatch<TPath extends string> = [IText, TPath]; // named, not inline
type TTextCollect = <TPath extends string>(
    ...args: TLocated<TPath>
) => TTextBatch<TPath>;
```

This **passes lint** (the quantified `TPath` flows to the named tuple codomain;
the inline forms `[string, TPath]` / `[number, TPath]` are `F-T` composite
codomain, but `[Array<INode>, TPath]` and a boundary-wrapped `[IText, TPath]`
are accepted once extracted to a named alias).

It does not solve the problem because its signature is `(node, path)`. It can
only be called at the rule's top level where `path` (`args[1]`) is in scope. The
`.map` / `.some` / `.filter` callbacks that the comparison needs are **unary**
(`(element, index, array)`) and have no `path`, so a path-threaded collector
cannot be used as a projection callback.

</the-near-miss>
<crux>

## Crux

No projection step is needed at all. A `string`/type-id projection (routes 1–3)
and an inline closure (route 5) are the wrong tools — but the curried matcher
(route 4) closes over the node under test and does the per-pair comparison
*inline* (`getText()`/`getStart()`, or `Type.isAssignableTo`). That is the
sanctioned form, and the entire dedup family is expressible with it.

</crux>
</cross-node-comparison-gap>
