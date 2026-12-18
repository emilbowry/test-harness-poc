# Configuration ontology conformance

The [suite](Suite.fst) checks 29 [Chapter 11 requirements](../REQUIREMENT.md) in 65 inputs. Each clause has a deletion witness. The [model](Config.fst) supplies the graphs, view choices, role grants and policy references. The [binding](Bindings.mjs) passes them to the frozen authoring and configuration libraries in Node.

| Operation | Cases | Clauses | Observed behaviour |
| --- | ---: | ---: | --- |
| validateContainment | 32 | 12 | Import acceptance, inherited and overridden child lists, and occurrence counts under shared branches, cycles and restricted views |
| evaluateProjection | 10 | 8 | Selection acceptance, every returned admissible child and the requested kind, materialised children, resolved dispatch path and constituent indices |
| scopeAndFlatten | 8 | 5 | First and repeated scope, flattened graph, formatted labels and worker admission inputs |
| configurationIdentity | 15 | 4 | Identity relationships under permutations, content changes, isolated sibling changes and historical ordered references |

The graph observations include entity metadata, ordered child groups and their restrictions, constituent coordinates, all view dimensions and entry domains, names and retained references. The comparison orders dictionary entries and coordinate sets by key. The model restricts view values and prunes unreachable children before determining the runtime content. The capability dictionary can be permuted independently of role order.

Identity checks compare the full equality pattern of the six returned opaque digests for two configurations. The observer assigns each distinct digest a number at first sight. This checks preservation and separation of identities, including collisions between domains. It does not establish exact hash bytes. Ordered multi-policy references occur only in historical identity inputs. New imports exercise missing, conditional, multiple and empty-stage lifecycle policies under the provisional profile. The policy boundary preserves the runtime identifier, role order and grants. The proof `flattened_policy_active` establishes that every in-range position of a nonempty, distinct-key policy is active in [Policy](../../requirement-6/policy/Policy.fst).

The frozen reference accepts two ambiguous nominal-identifier graphs and retains excluded view names in four runtime graphs. The six mismatches remain observable under strict testing. See the [configuration evidence](../COMMENTARY.md) and the [legacy baseline pin](CONFIG.pkl). The cases use synthetic labels and controlled graphs. They do not establish locale behaviour or exercise a deployment.
