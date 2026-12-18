# High Priority Fixes
---
## useEffect impossibility
[resolved]
Currently I'm very sure it is impossible to write a useEffect function. However ive now narrowed it down to purely additive or filter lints to narrowly allow us to type a proper RT useEffect.


We allow this slight relaxation on `function keyword defintion` plus in this exact case exclude the `explicit function return type`.

This is sufficient to allow typing of a morally correct use-effect. This includes a morally admisable closure violation which apparently doesnt get caught anyway. We effectively encode the graph of the Kleisli arrow:
```
effect  =  ⟨k, id⟩ : A → T(1) × A      (k : A → T(1),  id : A → A)
```
This infact is RT,  `effect = ⟨k, id⟩` is a pure pairing: it builds `k(a) : T(1)` and pairs it with `a`, and building a suspended action is pure — running it is the effect, and that happens later in React's commit phase.

We do this by precisely allowing these things:
1. There is a current bug where `Parameters<VoidFunction>` triggers a T8 error. NOT A T6 empty tuple err:
```
stage domain does not resolve to a tuple
    rewrite: declare the positional tuple and reference it by name
```

We then allow this **exact case**
Some function that obeys the grammer:
```ts
type TSomethingEffectful = <T>(...args:R<T>)=TReturn<T>
```
Where:
```ts
type TReturn<T> = [VoidFunction, R<T>]
// same R
```
Given the constraint that `R<T>` is exactly either some tuple case that `T` is a precise tuple definition and it is the trivial identity:
That is `R<T>=T` and T represents some tuple [...]

Or `R` is `Parameters` and `T` is exactly `VoidFunction`
> This allows the mount case of [] without allowing empty [] which is caught elsewhere.

This itself should not really be a lint, no error message, rather it is a silent sanctioned backdoor to write a useEffect.

> Note that R<T>=T is banned, it used in the prose to make the explanation consise, really we would be generic of T where T is an array and TReturn<T> is just [VoidFunction, T]

This is admisable since: In a pure, total setting, () -> A is isomorphic to A. The unit type has exactly one inhabitant, so a pure function out of it is pinned down entirely by the single value it returns — there's a bijection between such functions and values of A (categorically, A^1 ≅ A). A nullary pure function therefore carries literally no more information than the value itself.
> void codomain is permitted iff the domain is empty

We chose not to provide an explict message or hint since being too permisive here allows several backdoors, and hence the precise grammar to constrain to cases of useage in a useEffect (in future if we require other effectful things we will attempt to reuse this exception)

As such we can now write effects in these two forms exactly:
```ts
// finalEffect.types.ts
type TDeps<T extends number, U extends number> = [T,U];

type TWired<T extends number, U extends number> = [VoidFunction, TDeps<T,U>];

type TEffect = <T extends number,
    U extends number>(...deps: TDeps<T,U>) 
=> TWired<T,U>;


// FinalEffect.tsx
const myEffect: TEffect = (...deps) => [
    function (){
        console.log(deps?.length) 
    }
    ,deps];

const FinalEffect: ITicker = (...props) => {
    useEffect(...myEffect(1, 2));
    return <span>{props[0].children}</span>;
};
```
This currently gives:
```
emilbowry@Encompas Mac:~/visaris-worktrees/ui-form-lab/ > lint
src/FinalEffect.tsx:7 [F-E] function keyword definition
    rewrite: declare a named const arrow typed by a function alias
src/FinalEffect.tsx:7 [@typescript-eslint/explicit-function-return-type] Missing return type on function.
2 finding(s)
```
**or**
```ts
// finalEffect.types.ts
type TDeps<T extends VoidFunction> = Parameters<T>;

type TWired<T extends VoidFunction> = [VoidFunction, TDeps<T>];

type TEffect = <T extends VoidFunction>(...deps: TDeps<T>)
=> TWired<T>;

// FinalEffect.tsx

const effect: TEffect = (...deps) => [
    function (){
        console.log(deps?.length) 
    }
    ,deps];

const FinalEffect: ITicker = (...props) => {
    useEffect(...effect());
    return <span>{props[0].children}</span>;
};
```

To me this is sufficient to be able to adequately define the codomain:
- deps is in the return signature
- bypass closure (it is RT)
- do it in a defined strict way, that heuristically prevents bypasses

### Workable sln
I.e the lint should check that: for all function declarations, it is:
1. In a 2 length tuple
2. Assigned to a function whos return type is a tuple where the first element is VoidFunction
3. The function's argument is identical to the the tuple's second argument
4. In the case where the function has generic over VoidFunction, the argument and second element corresponds to:
    `Parameters<T>`
5. All other cases it must be an tuple
    - potentially where each element is a type param
        - [out-of-scope] this is currently a short coming in the lint since if we just catch one part of the codomain its treated as sufficiently narrowed, e.g.
        `type TDeps<T extends number, U extends number> = [T,U];` is valid to just be written as:
        `type TDeps<T extends number> = [T,T];`

--- 
## Interface inconsistency
### Part 1
[open]
Unlike unique typing there are currently some unacceptable issues with aliassing of interfaces
```ts
// badge.types.ts
import type { FunctionComponent, HTMLAttributes } from "react";

interface IBadgeProps extends HTMLAttributes<HTMLSpanElement> {}

interface IBadge extends FunctionComponent<IBadgeProps> {}

export type { IBadgeProps, IBadge };
```
This can:
Be repeated accross multipl e files, e.g. nothing here is flagged
```ts
// label.types.ts
import type { FunctionComponent, HTMLAttributes } from "react";

interface ILabelProps extends HTMLAttributes<HTMLSpanElement> {}

interface ILabel extends FunctionComponent<ILabel> {}

export type { ILabelProps, ILabel };
```
### Part 2
[open]
It also not the simplest form, it degenerates since we do not have narrowing implemented yet (and for other stuff like this there are many ways to express the type)
```ts
// badge.types.ts
import type { FunctionComponent, HTMLAttributes } from "react";

interface IBadgeProps extends HTMLAttributes<HTMLSpanElement> {}

interface IBadge extends FunctionComponent<HTMLAttributes<HTMLSpanElement>> {}

export type { IBadgeProps, IBadge };

```
### Potential workable sln
1. Flatten to the global assignment set (const bindings, JSX attribute assignments, spreads).
2. Unalias both sides to ground types (the forced T* aliasing is just an indirection to peel).
3. For the wrapped interface IProps, collect its footprint = every key that participates in an assignment: keys assigned at call sites (<Badge onClick={…}/>), keys read in the
body (props[0].children), keys flowing through a spread into a sink, each checked by assignability against the sink/source type.
4. The minimal interface is the footprint with each key's required type = the meet/join across its sinks and sources (a variance computation, not just a key-set union).
5. Flag extends E (or any wrap) that declares keys with no assignment anywhere — it's provably wider than its whole-program footprint. The fix is the projection of exactly the
footprint.

This is essentially dead-key elimination on the boundary interface, and it's a cross-file graph lint (footprint spans every call site) — so it's real engineering in graphFindings/the fact layer, but decidable, not conservative.

The type follows the term: Import["onClick"] carries | undefined faithfully because that's the external truth (this is mirroring, not authoring absence, so the null-rule doesn't apply). Whether the undefined survives the narrowing is then decided by the footprint — specifically whether any retained assignment conditionally evaluates the absent case. If nothing branches on absence, it's not in the required type; if something does, it is. Decidable from the (already
heavily restricted) conditional structure. No carve-out, no NonNullable.
---
## Banning optional-chaining:
[resolved]
1. Allows multiple expressible ways to execute one program
2. Agents get confused due to it increasing +1 complexity
---
## External imports in *.type.ts files
[resolved]
Currently the linter either misses some imports into type files that belong in `.interface.ts` files
---
## Unused parameters
[resolved]
I notice this sometimes happens when we need a curried defintion:
```ts
type TStateCell<S extends React.ReactNode> = [S];

type TUpdater<S extends React.ReactNode> = (...prev: TStateCell<S>) => S;

type TEventCell = [React.SyntheticEvent];

type TClickArgs<S extends React.ReactNode> = [
    React.Dispatch<React.SetStateAction<S>>,
    TUpdater<S>,
    S,
];

type TMakeClick = <S extends React.ReactNode>(
    ...args: TClickArgs<S>
) => (...event: TEventCell) => S;
const increment: TUpdater<number> = (...prev) => prev[0] + 1;

const makeClick: TMakeClick = (...args) => (...event) => {
    event[0].preventDefault();
    args[0](args[1]);
    return args[1](args[2]);
};

const Counter: TComponent = (...props) => {
    const [count, setCount] = React.useState(0);
    return (
        <button type="button" onClick={makeClick(setCount, increment, count)}>
            {count}
            {props[0]}
        </button>
    );
};
```
Notice that `event[0].preventDefault()` is only used to do nothing to game the linter, event is set as a mouse event. In the useEffect point we discussed that empty args necessitates void .

A potential solution lies from the graph too, but different projection:
```ts
type TClickArgs<S extends React.ReactNode> = [
    React.Dispatch<React.SetStateAction<S>>,
    TUpdater<S>,
    S,
];

type TMakeClick = <S extends React.ReactNode>(
    ...args: TClickArgs<S>
) => [VoidFunction, TClickArgs<S>];

const makeClick: TMakeClick = (...args) => [
    function () { args[0](args[1](args[2])); },   // k(args): suspended T(1), uses every arg
    args,                                          // id leg: A passed through verbatim, sufficient for codomain narrowing
];

// usage:  `onClick={ makeClick(setCount, increment, count)[0] }`
```

although now this shows that count is redundant and this is valid:
```ts
type TClickArgs<S extends React.ReactNode> = [
    React.Dispatch<React.SetStateAction<S>>,   // mentions S
    TUpdater<S>,                                // mentions S
];

type TMakeClick = <S extends React.ReactNode>(
    ...args: TClickArgs<S>
) => [VoidFunction, TClickArgs<S>];

const makeClick: TMakeClick = (...args) => [
    function () { args[0](args[1]); },   // k : () → T(1), uses both args, no ambient authority
    args,                                 // id leg : A → A, carries S for codomain narrowing
];
```

---
## Lazy loading
[Out-of-scope, wontfix] I think there is also a sanction exception of for lazy loading via
`export { MyComp as default};`

This is currently permitted but agents tend to hook up a *.d.ts file. I dont want to ban *.d.ts yet since there may be other issues that need temorary escape hatches