---
title: TODO — linter-ts gaps and the react plugin linter
date: 2026-06-12
status: open
---
<todo>

# TODO

<provenance>

## Provenance

- Items harvested from the first consumer exercise (`ui-form-lab`, the Counter family), 2026-06-12.
- Companion post-mortem: [ui-form-lab Counter exercise](./local-post-mortems/2026-06-12-ui-form-lab-counter-exercise.md).

</provenance>
<linter-ts-rule-gaps>

## 1. linter-ts — rule gaps

These are framework-independent and belong in the existing `linter-ts` rule set. All four were found as *silent passes* (the traversal is a total fold; silence means a missing arm, not a crash).

- **External-type boundary leak** — `counter.types.ts` references React's `Dispatch`/`SetStateAction`/`MouseEvent` directly inside type aliases and nothing fires; external imports belong wrapped in interfaces. Either fix the import resolution so the boundary rules see external type references inside `*.types.ts`, **or** rewrite the obligation as the effect-sink lint below, which catches the same leak at the use site.
- **Effect-sink lint (`f(A)` with no const assignment)** — a bare call statement whose image is unbound is *provably* effectful inside the grammar: a discarded image is either dead computation or an effect; dead code is banned elsewhere; therefore effect. Arm: every bare `ExpressionStatement` call must resolve its callee type to a `*.interfaces.ts` boundary name. This also closes the gap that nothing currently inspects bare `ExpressionStatement` calls.
    > [NOTE:] This touches the voided effect-sink rulings; it needs a fresh ruling, not a revival of the old canon.
- **Unused rest binder** — an arrow whose body never references its rest binder (`(...event)` in `makeIncrement`, `(...args)` on a propless `FC`) must declare `()`. Decidable, and does not conflict with the `args[n]` canon.
- **Bare keywords in all type positions** — keyword discipline currently fires only on the `bindingAnnotation` role; `useState<number>` (type-argument position) and `count: number` (interface member) pass unflagged. Extend the discipline recursively to every type position — the same recursive move `defined-literals` already made for values.

</linter-ts-rule-gaps>
<react-plugin-linter>

## 2. React/TSX plugin linter

A plug-in / additional linter, triggered for tsx or react codebases (e.g. `platform-type = "react-lib"`). Its core is the file-sort partition: **every declaration sort has exactly one home suffix, and every suffix admits exactly one sort.**

| suffix | admits |
| --- | --- |
| `*.types.ts` | type aliases (rule exists: `types-in-type-files`) |
| `*.interfaces.ts` | interfaces (boundary canon exists) |
| `*.hooks.ts` | `use*`-named functions, nothing else |
| `*.tsx` | FCs only; **zero** lowercase JSX tags (composition stratum) |
| `*.components.tsx` | FCs only; lowercase JSX tags admitted (intrinsic-leaf stratum) |
| plain `*.ts` | residual term helpers and defined literals |

- The suffix set is **closed** at the six above; minting further role suffixes (`*.handlers.ts`, …) is the Hungarian trap one level up.
- **FC detection dispatches on the binding annotation** (`: FC<…>`): decidable for free because `binding-form` already forces every binding to carry a declared annotation.
- **Hook closing arm** — any function calling a `use*` identifier must itself be `use*`-named or an FC; with the naming arm this makes the partition airtight without semantic analysis.
- **Locality arm** — a `*.components.tsx` export may only be imported by its stem-siblings; this turns the relational "main vs consumed" property into a checkable local law.
- **Rationale to record at ratification** — a lowercase intrinsic tag is a bare literal of the component algebra; JSX syntax fuses the term literal with its use site and offers no annotation slot, so the witness lives at file level. The type-literal twin (`const ButtonTag: "button" = "button"`, rendered as a capitalised element) was prototyped, typechecks with full intrinsic props checking, and was **rejected**: tags cannot widen, so the twin is a zero-content witness — Hungarian notation per tag.
- **Open ruling** — converse strictness for `*.components.tsx`: may leaves also reference custom components, or intrinsics plus `children` slots only? Strict gives a genuine two-level grammar and forces the slot pattern, but rewrites every wrapper `div`; decide by measured rollout, ratify the one-way ban (no intrinsics upstairs) first.
- **Open ruling — props-bag sort follows the consumer's stratum** — `ICounterViewProps` originally mixed sorts: `onIncrement` is genuine boundary (wraps a DOM event contract), but `count: number` was an internal datum riding in boundary clothing. Context/setter propagation was examined and rejected (the context object's type has no lawful home; `TCount = number` is an unnameable identity alias; ambient consumption breaks the `FC<P>` mapping). The over-general law "every `I*` member resolves to an external contract" was also refuted: a prop may be propagated for logic and never displayed, and internal data legitimately flows between our own components. The stratified law: **leaf (`*.components.tsx`) props are `I*` interfaces whose members are external contracts only — anything crossing into a leaf is first projected into boundary vocabulary (display → `ReactNode`, behaviour → handler types, attribute-like data → `ComponentProps<…>`-derived members), with the projection computed upstairs; composition (`*.tsx`) props are named `T*` composites with witnessed-TName members — internal data travels internally and never pretends to be boundary.** A composition bag ferrying genuinely-external members downward references an `I*` sub-record by name, so external contracts still live only in interfaces files. Decidable by annotation dispatch: `FC<P>` argument must be an `I`-name in `*.components.tsx` and a `T`-name in `*.tsx`. **This ruling and the leaf-strictness ruling above are one decision**: strict leaves (intrinsics plus slots, no computation) is exactly the condition under which leaf props stay pure external vocabulary; ratify together or not at all. Resolved instance: `ICounterViewProps` now carries `children: ReactNode` plus the handler — correct as a leaf bag; the `T*`-bag half awaits the first composition child.
- **Folder arm [DEFERRED]** — every stem family `a.*` / `A.*` extracts to folder `a/`, triggering only when a term file has a `types`/`interfaces` sibling (so `lints/core/` stays put and only `walk/` would extract). The suffix partition forces stem families into existence, so foldering may emerge unlinted in human-edited dirs; expect agent-generated dirs to need the explicit arm eventually — the sibling trigger above is the draft.

</react-plugin-linter>
<styles-convention>

## 3. Styles convention

- `CSSProperties` values — and functions returning `CSSProperties` / csstype derivatives — belong in `*.styles.ts` files. This is an author convention rather than a type-level proof, adopted for glance-comprehension; it prompts re-use and good factorisation of styling (a large fraction of styling is reused).
- Consider linting **against** `.css` / `.module.css` files entirely, preferring React hoisting of `<style>{...}</style>` for the cases that need actual sheets.
- **[DEFERRED]** the fully-typed stylesheet system: an author prototype exists that fully types hoisted sheets and provides a generation helper. Record as a type extension of the `*.styles.ts` convention, to be specified when the convention is ratified.

</styles-convention>
</todo>
