# Concurrent contributions and settlement

[Requirements 6.8 and 6.9](../REQUIREMENT.md) · [Laws](Handover.fst) · [Probes](Suite.fst) · [Node binding](Bindings.mjs)

Run `./checkpoint --suite handover` from the specification root. The suite has 111 native cases and 21 independently checked clauses.

## Two independently callable operations

- **Admission** exercises 80 histories. Two contributors join, submit repairs or verdicts in either order, optionally replay submissions and leave in either order. The operation ends after the first departure. One contribution can be held at both findings. Each prefix has a credit per holding. The binding reads the remaining membership and the stored records, including identity, original note and verdict, timestamp, author, witness, photo references, placements and effective credit. It orders the unordered store records by arrival for the comparison.
- **Last departure** supplies 31 independent withdrawals. Each specifies an active role, a complete pinned policy, publication, lifecycle ownership and findings with prior deltas and credited contributions. Cases include two, three and five stages, a shorter lifecycle, a descendant owner and absent ownership. Five paired histories also use two holdings for the same identities. The binding checks individual credits at each node, prior credit and evidence retention, resulting stage and publication. A retained visit needs a fresh opening. A terminal visit needs a readable completion and an independently readable earlier archive after another completion. A missing owner must leave the cold workflow unchanged without publishing a successor.

## Guarantees and limits

[Handover.fst](Handover.fst) proves that the aggregate decision is invariant under adjacent swaps and duplicate delivery. Failure takes priority. A submitted repair with delta zero still advances the aggregate once. The separate credit allocation selects the first failure or, in its absence, the first contributor. For any pair of distinct identities with the same holdings, the proof transfers the admitted entries unchanged to the settlement input at every holding. The settlement consumer also checks arbitrary supplied entry lists for placement, unique IDs and credit allocation.

A prior zero or cancellation to zero participates in the minimum. An empty history without contributions does not. The selection lemmas establish both directions of membership before the minimum proof. Native cases vary the order of those histories, the number of findings and whether a finding was already ahead.

The suite bundles the frozen hot store, settlement operation and archive store from the selected revision. [Storage.mjs](Storage.mjs) supplies isolated object bytes and a primitive command port for the store's own Lua scripts. [Commands.lua](Commands.lua) keeps time fixed during a trace, so a positive expiry cannot mature. No server or network is involved. The evidence starts with witnessed contributions and opaque IDs. It does not establish client-side identity derivation, photo transport, expiry, concurrent storage safety or durability after a crash.
