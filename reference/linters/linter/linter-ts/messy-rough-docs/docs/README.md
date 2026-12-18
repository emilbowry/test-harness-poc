
Below will be the list of corrections to the linter to correct from experimenting with tsx/react.
---
# Lint Corrections
## *.interface.ts files
- Needs to verify that all **imports** are outside the internal code. i.e should be from node modules
- or perhaps more robust is checking the inverse. Seeing invocations of `f(x)` (unassigned to some const), to catch effectful functions.
- however would be hard to in general differentiate for form f(g(x)) -> cant decidebly tell without inspection of the fn signatures whether this is curried or effectful

- **External-type boundary leak** — `counter.types.ts` references React's `Dispatch`/`SetStateAction`/`MouseEvent` directly inside type aliases and nothing fires; external imports belong wrapped in interfaces. Either fix the import resolution so the boundary rules see external type references inside `*.types.ts`, **or** rewrite the obligation as the effect-sink lint below, which catches the same leak at the use site.
- **Effect-sink lint (`f(A)` with no const assignment)** — a bare call statement whose image is unbound is *provably* effectful inside the grammar: a discarded image is either dead computation or an effect; dead code is banned elsewhere; therefore effect. Arm: every bare `ExpressionStatement` call must resolve its callee type to a `*.interfaces.ts` boundary name. This also closes the gap that nothing currently inspects bare `ExpressionStatement` calls.
    > [NOTE:] This touches the voided effect-sink rulings; it needs a fresh ruling, not a revival of the old canon.
    > [???:] Any effectful function is necessarily not defined by us, hence we can import and resolve - void is still banned. I want AI to produce only pure functions, if anything is necessarily impure, I will write it.

## Styling
- `CSSProperties` values — and functions returning `CSSProperties` / csstype derivatives — belong in `*.styles.ts` files. This is an author convention rather than a type-level proof, adopted for glance-comprehension; it prompts re-use and good factorisation of styling (a large fraction of styling is reused).
- Consider linting **against** `.css` / `.module.css` files entirely, preferring React hoisting of `<style>{...}</style>` for the cases that need actual sheets.
- **[DEFERRED]** the fully-typed stylesheet system: an author prototype exists that fully types hoisted sheets and provides a generation helper. Record as a type extension of the `*.styles.ts` convention, to be specified when the convention is ratified. See `references/style.types.ts`

## Other
- **Unused rest binder** — an arrow whose body never references its rest binder (`(...event)` in `makeIncrement`, `(...args)` on a propless `FC`) must declare `()`. Decidable, and does not conflict with the `args[n]` canon.
- **Bare keywords in all type positions** — keyword discipline currently fires only on the `bindingAnnotation` role; `useState<number>` (type-argument position) and `count: number` (interface member) pass unflagged. Extend the discipline recursively to every type position — the same recursive move `defined-literals` already made for values.
- *type imports* perhaps extend with utility types, allowing then html element props and props of form `on${Capitalize<T extends string>}` to be propagated.

---
Other lints
- need to spot react native files, though probably obey the 
- Cross-language:
    - I think the most critical lints that should be done first in other languages. 
        - Complexity
        - Line length
        - Forcing defined aliases
        - file extension conventions
        - deduplication of type definitions
    - These should make further refactoring easier (i may have missed some other critical ones)

The avoidance of all agentic effectful code is to force referential transparency - this helps me debug code that i havent implemented
Documentation is often superseeded by type definitions
Complexity bounds cognative load and increases opportunity to refactor

Perhaps force co-location, where \*.types.ts \*.interfaces.ts and a \*.ts/\*.tsx exist they must be bound to the same folder. 
Shared type files are allowed to exist for reuse (hence the constraint is the two files)

---
Intention: Define a strict and somewhat decidable sublanguage of typescript that:
1. Restricts expressiveness such that blocks of code whos functionality is identical have a bound set of possible implementations
2. Restrict these isomorphic implementations to a "cannonical" representation.
- This means atmosing as much as possible
    - Side effects:
        - are far less duplication and hence churn
        - Readibility from .types.ts not docs. When code changes, the types must too, comments often can lag or become unrelated
        - Understanding from a glance for the initiated. Each function does exactly one thing. Single responsibility to the max
        - Refine types as much as possible, errors are prevented because they cannot be expressed
        - Term and type level duplication is ideal:
            - Double check definition
            - Blocks regression errors and divergences
            - For a refined enough type definition, implementation is trivial - it is possible in theory to refine to exactly 1 inhabitant
        - Code reuse and extensibility
        - Debugging and testing perhaps can even become trivial and generatable purely from type definitions
- Code gen is stochastic, and unbound. Errors creep since infinte possible implementations - lets just ban infinite represenations (or at least have ab obvious/canonical implementation)
--- 
# TS extension
The lint is difficult to initally implement for jsx however i think we can provide context or messages for jsx. The key issue is prop passing, since props are fixed k:v form.
Standard props are fine since theyre defined externally and can be wrapped in a *.interfaces.ts file

Custom props however are not covered here. But i suspect that these degenrate into 1 of a few cases which all have equivalent valid implementations:
1. Arguments for hooks, often can be bound by a curried binding into the `on${Capitalize<string>}` attribute slot.
2. React Node types, covers displayable numbers that may be manipulated as hooks but i think can be propagated via children
3. Valid in .ref
4. Where our intendation level (causes a max of 1 nesting level) would mean we cannot directly put some value into an object's probs and can be propagated it insists we use the context API
    - i.e if prop needs to be propagated outside of the FC it probably should be in a context block since from the function definition we do not know **where** in the subtree it is accessed
    - since value is an external api it is valid k:v but importantly what we assign to value is not forced into a k:v form
--- 
other todo
Type paramters enforced as single letter. Enforce uniqueness in the rare case where we need multiple generic args (porbably impossible due to other lints but i find that the uniquness isnt enforced in TS an issue since sometimes i mistake the scope of a generic)
- Codex hooks

---
regex rules
Probs can use string literals to coerce specificity via regex, i.e a named type string literal which is a substring of another