# Roles and phase presentation

A role belongs to one pinned configuration at a particular zero-based position. Its key identifies a row in that configuration’s capability table. Holding a given key in two configurations need not confer the same authority. [Role lookup at 6.1.3](../REQUIREMENT.md#L8) and [phase presentation at 6.2.5](../REQUIREMENT.md#L38) both take the selected pin as input. With `n` roles, positions zero through `n − 1` are active, `n` is terminal and every other integer lies outside the policy.

## Evidence and boundary

The historical [policy description](../../../../../../forge/docs/internal/visaris/data-model/configuration/work-policy-and-capabilities.md) describes the two capability bits and gives one deployment’s labels. Its [publication history](../../../../../../forge/docs/internal/visaris/data-model/configuration/artifacts-and-identity-hashes.md) explains how an existing workflow retains its pin. These documents refer to the historical development branch. The executable target is the separate, frozen testing revision `c96c3a1919aede3645a0877c4ada42be2d0d758e`.

| Public boundary | Observable obligation |
| --- | --- |
| [configuredRole](../../../../../development/core/testing/libraries/data-model/core/configuration/src/policy.ts#L4) in `@visaris/configuration` | Return the exact key at the active position. Terminal and invalid positions both return JavaScript `undefined`. |
| [phasePresentation](../../../../../development/core/testing/libraries/data-model/applied/local-data/src/labels.ts#L35) in `@visaris/local-data` | Observe both presentation text and the remediation flag. An active stage requires remediation exactly when it permits commit and forbids propagation. Terminal and invalid positions have distinct fallback text. |

The [bindings](CONFIG.pkl) specify two separate calls. Each receives its own encoded copy of the same policy and position. The verifier derives neither answer from a previous native call. The lookup alone cannot expose either capability bit. The presentation exposes one Boolean combination of the bits. The [local action checks](../../requirement-4/access/README.md) use the same [pin encoding](Pin.fst) to check Create and Edit, Pass and Fail, and Complete at the public action boundary.

The history row in [3.7.5–7](../../requirement-3/REQUIREMENT.md) uses the stage label and can separately reflect a closed view. Observing the presentation function alone leaves that rendering and the item status precedence in 6.2 untested.

## Policy and proofs

[Policy.fst](Policy.fst) pairs each key with its capabilities in an ordered sequence. The input type requires distinct keys within a pin, so projecting to the two native collections preserves the assignment. This is a supported input assumption. The code here makes no claim about accepting or rejecting duplicate keys in publications.

The witness consumes positions one stage at a time. Independent predicates use the sequence length and direct indexing. [Theorems.fst](Theorems.fst) establishes the following for all finite policies in that domain and all integer positions.

- `location` distinguishes active, terminal and invalid positions. The terminal position equals the number of roles in the supplied pin.
- `lookup_exact` and `presentation_exact` prove that the respective sets of obligations describe exactly the witness results.
- `equivariance` and `renamed_policy` prove that a change of keys preserving stage order and the two capabilities preserves the selected capabilities and remediation decision. The changed keys must remain distinct to form a valid new pin.

The terminal rule describes a presentation function. Settlement may use the separately published prefix counts described in the historical documents. These operations do not establish when a workflow reaches the terminal position.

## Native examples

[PolicyChecks.fst](PolicyChecks.fst) supplies 30 direct calls per operation, 14 fixed semantic checks and alternative outcomes for single-law deletion. The examples include every combination of the two capability bits. The full fixture set supplies an independent deletion witness for each of the nine leaf laws.

| Pin | Position | Configured key | Commit | Propagate | Remediation |
| --- | ---: | --- | --- | --- | --- |
| four | 1 | Service | yes | no | yes |
| reassigned | 1 | Service | yes | yes | no |
| reordered | 3 | Service | yes | no | yes |
| relabelled | 3 | Service | yes | yes | no |
| singleton | 0 | Closed | yes | no | yes |
| singleton | 1 | absent | — | — | no |

The last two rows both display `Closed`. The active role’s key and remediation flag distinguish it from the terminal position. Other fixtures include an empty sequence, whitespace in a key, a key equal to the invalid-position fallback text, negative indices and both safe-integer limits.

The empty key case distinguishes an absent lookup from an available key that happens to be falsy in JavaScript. It is a direct test of the declared string domain. It makes no claim that publication accepts a blank label.

Each supplied pin contains a synthetic configuration identity, the ordered role keys and their capabilities. The [encoding](Pin.fst) omits unrelated graph fields and storage limits. Tests exercise directly supplied states. They do not establish publication validity, hash construction, workflow reachability or access control. The wire format covers JavaScript safe integers and reserves `$` as a dictionary key for the undefined sentinel. The mathematical renaming proof is independent of the wire format.

## Interpreting guard mutations

The execution domain uses ordinary dense arrays built from JSON with no additional indexed properties on the array or its prototype. No getters or proxies observe reads. Let `i` be a supplied safe integer and `n` the array length. The native safe-integer check therefore evaluates to true. An unguarded array read at a negative position or a position at least `n` returns `undefined`, the same observation as a rejected lookup. Every guard below accepts every valid position.

| Mutated guard on the supported domain | Additional positions read |
| --- | --- |
| `(true && i >= 0) \|\| i < n` | Every invalid position and the terminal position |
| `(true \|\| i >= 0) && i < n` | Negative positions |
| `true && i >= -1 && i < n` | Position −1 |
| `true && i >= 0 && i <= n` | The terminal position |

The lemmas `read_exact`, `relax_bounds` and `alternatives` in [Theorems.fst](Theorems.fst) prove the corresponding equalities for the model of a dense array. The argument for native observational equivalence depends on the stated JavaScript assumptions. Changing the lower bound to `i > 0` or `i >= 1` loses the first key of every nonempty policy.

Run from the specification root.

```sh
./checkpoint --suite policy
./checkpoint --suite policy --mutate
```

The shared [predicate definitions](PolicyChecks.fst) are also compiled separately when a mutation prevents [certification](Suite.fst). Only a changed verdict on fixed evidence or a failed independent property earns detection credit.
