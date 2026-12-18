# Editor presentation, local edits and note metadata

Run `./checkpoint --suite editor` from the specification root. The suite has 45 observations across three operations.

## Presentation

Twenty-five [editor cases](Editor.fst) cover creating beside a draft, reopening a linked group, selecting catalogue paths, an unnamed choice, a singleton option requiring explicit selection, another view, configurable roles and photo limits, pending evidence, read-only browsing and a return after failure. Photo counts include repeated entries and exclude the worker's earlier visits. Saved images being replaced count once.

The [binding](Bindings.mjs) preserves the raw order of `editorPresentation.data` and checks the displayed card order separately. [EditorPresentationMapping.swift](../../../../../development/core/testing/mobile/ios/VisarisInspect/Application/Sources/VisarisInspectApplication/Worker/Editor/EditorPresentationMapping.swift#L137) consumes the row's contribution cards. [Work Surface projection](../../../../../development/core/testing/libraries/data-model/applied/local-data/src/work-surface-presentation.ts#L602) supplies the newest first. One history reverses storage order.

## Local writes

Thirteen [group histories](GroupDraft.fst) acquire a workflow and invoke production SQLite mutations. They cover creation with empty content, explicit quantities, differing roles, a content replacement, a structural rewrite, completion with edits, another draft on established work and selective deletion. The checks read the resulting node identities, parent edges, nominal choices, severity, placement and each contribution with its full set of holdings. Removing a private draft must preserve earlier submitted work. Removing the only evidence must remove its row and pin while leaving the catalogue available.

These histories exercise local persistence and projection. Native confirmation, navigation and dismissal, photo acquisition, remote delivery and crash recovery remain separate boundaries.

## Notes

[Notes.fst](Notes.fst) shares [the numeric and whitespace model](../../requirement-4/interaction/Amount.fst) with the interaction suite. It excludes blank material names, negative values, NaN, infinities and overflow from admitted submissions. Seven valid submissions pass through the [production metadata codec](../../../../../development/core/testing/libraries/data-model/core/ontology/src/note-meta.ts). They check prose, names and ordering, independent hours, zero and the exact binary64 encodings of decimal values including a tenth. The codec receives only admitted values. Native form validation is a separate interaction.
