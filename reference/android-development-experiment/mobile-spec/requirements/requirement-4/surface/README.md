# Work Surface, history and neighbouring inspections

Run `./checkpoint --suite surface` from the specification root. The suite has 40 observations across three boundaries. Each uses a pinned [catalogue and policy](LocalCatalogue.fst). [Catalogue.mjs](Catalogue.mjs) translates the configured severity dimension to the spelling used by the frozen reference. Alternative views, catalogue ordering and the number of roles remain inputs.

## Rows and pins

[Surface.fst](Surface.fst) selects the unique ordered subsequence that satisfies all active filters. Twenty snapshots exercise a shared unplaced pair, two witnessed items and a private draft. Filter options retain first appearance order. An expired status clears while vanished multi-select values remain selected. An explicit selection of every occupied grid excludes the unplaced item. A point on both internal boundaries belongs to grid 6 and the maximum point to grid 8.

[Bindings.mjs](Bindings.mjs) reads projected rows in order, including number, quantity, label, severity, entry time, witness and note. It compares all pins, coordinates and accessible labels independently of row filtering. The coordinates use quarter units. Only pin drawing order is immaterial.

## Contribution history

Eight [history snapshots](History.fst) cover contributions from different authors, pending completion, private drafts, reversed delivery, another view and a four-stage policy. The displayed cards identify each contribution and report, preserve attribution, notes, available photos, views, severity and grid, and order creation times newest first. The editor's raw submitted identifiers retain storage order. The worker's own counted photos determine the remaining allowance.

## Neighbour joins

Twelve [neighbour histories](Neighbour.fst) acquire local inspections and call the production vehicle selection, sign-off, membership and join operations. They cover a missing destination without a cached publication, existing members, confirmation, a repeated request, signed-off and closed neighbours, and matching or mismatched roles. Navigation alone must leave the pending request set empty. Repeating a confirmation retains one request for the selected sibling.

The observations cover local decisions and retained requests. They do not exercise server advertisement races, a fresh cached publication, UI prompts, timed-out joins, native gestures or asynchronous refresh ordering. The [editor suite](../../requirement-5/editor/README.md) exercises actual linked-item deletion and the resulting row, pin and catalogue state.
