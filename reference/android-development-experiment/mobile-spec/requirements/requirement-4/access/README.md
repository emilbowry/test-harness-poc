# Local action decisions

The [local permission rules](../REQUIREMENT.md#L32) and [item decision rules](../../requirement-6/REQUIREMENT.md#L49) describe two results of one call. The [public export](../../../../../development/core/testing/libraries/data-model/applied/local-data/src/index.ts#L2) is `actionAffordances(state, actor, node)` in `@visaris/local-data`. The [binding](CONFIG.pkl) targets the built JavaScript from testing revision `c96c3a1919aede3645a0877c4ada42be2d0d758e`.

With a live root at the selected role's position and an inherited item with a status, changing the pin or membership changes the decisions as follows.

| Commit | Propagate | Member | Create and Edit | Item decisions |
| --- | --- | --- | --- | --- |
| Yes | Yes | Yes | Enabled | Pass and Fail |
| Yes | Yes | No | Enabled | None |
| Yes | No | Yes | Withheld | Complete |
| No | Yes | Yes | Enabled | Pass and Fail |
| No | No | Yes | Withheld | None |

The [work surface reference](../../../../../../forge/docs/internal/visaris/mobile-application/surface.md#what-the-worker-can-do) distinguishes local saving from authority to complete an item. The [row decision table](../../../../../../forge/docs/internal/visaris/mobile-application/surface.md#acting-on-a-row) gives inherited work priority over ordinary completion. The [editor](../../../../../development/core/testing/mobile/ios/VisarisInspect/Application/Sources/VisarisInspectApplication/Worker/Editor/EditorPresentationMapping.swift#L320) checks the presence of both verdicts. Either array order for that pair satisfies 6.3.3.

## Scope of the evidence

[Access.fst](Access.fst) imports the ordered [policy](../../requirement-6/policy/Policy.fst) and [phase calculation](../../requirement-6/phase/Phase.fst). The model covers multiple root openings and an ordered collection of private, pending and witnessed contributions on one item. An absent, unwitnessed or closed root cannot supply saving authority, even when the role index is zero. The root and item phases use the sum of their witnessed numeric contributions. A nonempty history that cancels to zero remains distinguishable from missing evidence.

[AccessProof.fst](AccessProof.fst) proves that the seven clauses determine exactly one decision after accounting for verdict order. It also proves that switching membership preserves the Create and Edit result and that a nonmember receives no item decisions. These proofs range over the model. The native evidence covers the 34 inputs in [Suite.fst](Suite.fst), each with an independently stated expected decision. For each input the verifier probes all eight encodings of the two possible creation permissions and four possible control lists.

The binding uses direct in-memory holdings. Current, previous and unrelated sign-off markers exercise the proof that marker changes preserve item decisions. The same [pin encoding](../../requirement-6/policy/Pin.fst) supplies role keys and capabilities to both this operation and the policy queries. The terminal case probes an unassigned position at the public function. It makes no claim that a worker can select that position through the app.

The operation exposes neither the save flag nor status directly. These checks leave 4.2.5's native selector conditions, joins, writes, database queries and actual sign-off transitions for separate observations.

Run `./checkpoint --suite access` from the specification root.
