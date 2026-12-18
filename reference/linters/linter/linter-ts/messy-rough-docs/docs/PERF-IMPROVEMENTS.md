---
title: Linter performance — completed fixes and pending work
status: living
date: 2026-06-18
---
<perf-improvements>

# Linter Performance — Completed and Pending

<context>

## Context

When the linter was repointed to run on its own source (the `bootstrap-v2`
build), a single-file `lint src/engine/cli.ts` took ~27.5s. Profiling each rule
in isolation traced the cost to a handful of rules doing expensive per-node work
— full-file walks, ancestor recursion, project-wide reference searches — *before*
(or *without*) a cheap structural gate. This file records what has been fixed and
what remains, so the work can resume after merge.

> [NOTE:] These changes are performance-only and preserve findings — each rule
> was re-run before and after and its finding count compared (all unchanged,
> currently zero on this codebase). The rules are **not yet** behaviourally
> tested end-to-end; that validation is separate from this work.

</context>
<completed>

## Completed fixes

Each fix has a post-mortem under `local-post-mortems/` dated 2026-06-18.

| rule | before | after | scope measured | change |
| --- | --- | --- | --- | --- |
| max-indentation | 20,326ms | 9ms | one file (`cli.ts`) | O(n²) "first leaf on line" rescan → O(n) whitespace-prefix text check; also removes a multi-line-template false positive |
| dedupe | 1,631ms | 3ms | one file (`cli.ts`) | family-instance walk pre-filtered to template-longhand candidates (`filter(A).filter(B)`) |
| unify | 1,622ms | 3ms | one file (`cli.ts`) | parallel-family walk pre-filtered to conditional-family candidates |
| constructive-elimination | 1,590ms | 112ms | whole tree (90 files) | gate on `collectNodes(...).some(isConditionalType)` instead of per-node ancestor recursion across five arms |
| no-dead-components | 1,179ms | 925ms | whole tree | `findReferencesAsNodes` computed once per candidate instead of twice |

Trajectory: single-file `lint cli.ts` ~27.5s → seconds; whole-tree rule time
≈ 4s. The `getType().isTuple()` call in `no-dead-components` is already gated
behind the cheap `isValueRestParam` structural check, so it needed no change.

</completed>
<pending>

## Pending work

Ordered by expected payoff. None of these are started.

<scoping>

### 1. Scope each rule to the file kinds it can produce findings on

The highest-leverage item. The discipline forbids inline types and enforces
unique named aliases, so every type-level construct lives only in a
`*.types.ts` / `*.interfaces.ts` file; value `*.ts` files carry the bulk of the
nodes. A rule anchored to a type declaration produces nothing on a value file and
should not visit one — and vice versa.

**Soundness is self-justifying**: skipping (type-rule × value-file) is correct
*because* the inline-type bans keep value files type-decl-free; skipping
(value-rule × type-file) is correct *because* `types-in-type-files` keeps type
files value-free. The partition rule follows: **the enforcers of the separation
stay global ("both"); everything anchored to one side scopes to that side.** A
future rule that is mis-bucketed silently breaks this, so it is worth a guard.

Proposed classification (needs a one-look audit per "both" entry to confirm it is
an enforcer, not a mis-bucket — e.g. `no-unknown` is "both" only because
`unknown` can appear in a value annotation):

| bucket | rules | runs on |
| --- | --- | --- |
| type-decl only | constructive-elimination, dedupe, unify, totality, refine, parametric-flow, relevant-type-params, type-anf, valid-fn-type, valid-mapped-pi, valid-tuple, valid-type-params, valid-union, no-hidden-axis, no-identity-alias, no-optional, no-overloads, boundary-wraps-external, boundary-form | `*.types.ts`, `*.interfaces.ts` |
| value/term only | term-anf, binding-form, cell-form, staged-arrow, mutation-form, no-dead-components, defined-literals | non-type `*.ts` |
| both (enforcers + cross-cutting) | types-in-type-files, no-anonymous-object-type, no-absent-forms, no-fiat-nominal, no-unknown, dispatch-record, no-banned-terms, no-local-boundary-imports, provenance-comments, max-indentation | all |

Mechanism (in `cli.ts`, ~a dozen lines): an `isTypeFile(path)` suffix check
(`.types.ts` / `.interfaces.ts`) splits `fileFindings` into `typeRules ∪
bothRules` vs `valueRules ∪ bothRules`; `graphFindings` (dedupe/unify/totality/
refine — all type-only) skips value files wholesale. This also speeds the
per-file write hook: editing a value file no longer runs the type-rules, and
editing a type file no longer runs the value-rules.

</scoping>
<collect-once>

### 2. Compute the descendant list once per file, and once per multi-arm rule

Every rule calls `collectNodes(...)[0]` → `getDescendants()`, and multi-arm rules
(`dedupe`, `unify`, `constructive-elimination`, `no-absent-forms`, …) call it
*per arm* — ~50+ full walks per file. Sharing one list across all rules is the
biggest structural win (~1–2s) but needs an interface change (rules accept the
precomputed list), since the subset bans `Map`/`WeakMap` so memoisation is
unavailable. Cheaper interim with no interface change: within each multi-arm
rule, hoist `collectNodes(...)[0]` into one local that the arms filter.

</collect-once>
<remaining-targets>

### 3. Remaining per-rule targets

- 1. **no-dead-components** — after the single-reference fix, the residual cost
  is one `findReferencesAsNodes` per candidate plus the tuple `getType` calls;
  the type-file scoping (item 1) removes the rule from type files entirely, which
  is the cleaner lever than another micro-fix here.

- 2. **unify converse arms** — `hasConverse` still walks the file per canonical
  arrow, and `conversesWith` does four `getDescendants` per arrow pair, i.e.
  O(arrows² × walk) on type files. Pre-filter to canonical arrows once and reuse
  the arrow list (same shape as the family fix).

- 3. **dedupe canonicalise** — `isAssignableTo` is pairwise O(aliases²) on type
  files. Compare canonical *text* first (cheap) and only fall back to
  `isAssignableTo` when texts differ-but-might-be-equal; most pairs reject on the
  cheap test.

</remaining-targets>
</pending>
<pathology>

## The common pathology

Every fix above is the same shape: **expensive work — a full-tree walk, ancestor
recursion, or a project-wide reference search — performed per node before any
cheap gate that proves the work is relevant.** The general remedy is a cheap
structural (or file-level) filter in front of the semantic walk. For findings
that require a rare construct (conditional types, tuple rest-params, template
families), a *file-level* "does this file even contain the trigger?" gate is the
highest-leverage form — and item 1 above generalises that to "does this file
*kind* ever carry the trigger?"

</pathology>
</perf-improvements>
