# Configuration ontology, containment, views and identity hashes

<requirements>
- 11. The configuration model shall define admissible entity hierarchies, view projections, work policies and content-addressed identities independently of any single domain vocabulary.
    - 11.1. The configuration model shall validate containment structure, inheritance overrides and effective cycle freedom.
        - 11.1.1. If a configured type declares a type reference or a configured term omits or mismatches its type kind, the configuration validator shall reject the configuration.
        - 11.1.2. If an entity kind, child group kind or dispatch kind is absent from the declared kinds list, the configuration validator shall reject the configuration.
        - 11.1.3. When a configured term omits a child group for an inherited kind, the containment graph shall inherit that kind's child group from its configured type.
        - 11.1.4. When a configured term declares a child group for a kind, the containment graph shall replace its type's group for that kind wholesale even when the overriding member list is empty.
        - 11.1.5. If a containment cycle remains traversable under at least one permitted view assignment, the configuration validator shall reject the configuration.
        - 11.1.6. When a structural containment cycle is broken by disjoint view parameters, the configuration validator shall accept the configuration.
        - 11.1.7. When multiple branches share the same configured entity without forming an ancestor cycle, the subtree materialiser shall allow the shared reference while rejecting any ancestor cycle.
        - 11.1.8. If distinct configured entities in one post-dispatch subtree share a nominal identifier, the configuration validator shall reject that ambiguous catalogue while permitting repeated references to the same entity.
    - 11.2. The configuration model shall evaluate view selections and dispatch path admissibility deterministically.
        - 11.2.1. If a view selection has the wrong dimension count or includes an undeclared value, the projection validator shall reject the selection.
        - 11.2.2. When view parameters specify multiple dimensions or multiple values within a dimension, the admissibility evaluator shall require every listed dimension to match at least one of its listed values.
        - 11.2.3. When a dimension is omitted from view parameters, the admissibility evaluator shall permit every declared value of that dimension while treating an empty value list as unsatisfiable.
        - 11.2.4. When checking a child relation under a view selection, the admissibility evaluator shall intersect the child entity, its configured type if it is a term and the parent-child relation parameters.
        - 11.2.5. When resolving a dispatch path, the graph resolver shall require a permitted term root without a constituent index, consecutive admissible edges, authoritative stage indices and termination at the dispatch kind.
        - 11.2.6. If a dispatch path continues below an entity of the dispatch kind or supplies an index differing from the authoritative constituent index, the graph resolver shall reject the path.
    - 11.3. The configuration model shall preserve constituent indices, scoped projections and role display labels.
        - 11.3.1. When a parent type declares an ordered child group, the constituent index shall equal the zero-based position of the child's type in that parent type group regardless of term overrides.
        - 11.3.2. When a parent type declares an unordered child group, the constituent index shall be absent.
        - 11.3.3. When scoping a global configuration to a root term, the scoping projection shall retain only view-reachable entities and preserve pre-scoping constituent indices, entry view domains and overriding empty child groups.
        - 11.3.4. When scoping is applied again to an already scoped configuration for the same entry root, the scoping projection shall return an equivalent configuration idempotently.
        - 11.3.5. When flattening a scoped configuration with a work policy, the runtime projection shall strip entity work-configuration references, restrict view values to permitted entry domains and prune semantic names to retained keys.
        - 11.3.6. When formatting a role label from configured aliases, the policy formatter shall omit UUID strings, capitalise a unique name and prefix duplicate names ignoring case with the one-based stage number.
    - 11.4. The configuration model shall compute canonical content-addressed identities for publications and runtime pins.
        - 11.4.1. When unordered child-group members, entity order, kind order, semantic name keys, capability keys or view-parameter value lists are permuted, the runtime configuration identity shall remain unchanged.
        - 11.4.2. When role order, view dimension order, view value order, ordered child-group member order or entity alias order changes, the runtime configuration identity shall change.
        - 11.4.3. When a global configuration changes only an unrelated sibling project root, the global publication identity shall change while preserving the unaffected project's flattened runtime configuration identity unchanged.
        - 11.4.4. When identifying historical configurations that carry several ordered policy references on one entity or relation, the publication identity function shall distinguish changes to that order.
    - 11.5. Where the provisional project lifecycle profile applies, the configuration service shall validate the ownership and stage limits of each imported lifecycle.
        - 11.5.1. If a persisted global configuration contains unknown wire fields, duplicate dictionary keys or negative or non-integer account or photo caps, the import validator shall reject it.
        - 11.5.2. If a project is nested, a subproject lacks exactly one project or subproject parent or a policy is attached outside a project or subproject term, the project lifecycle validator shall reject the import.
        - 11.5.3. When importing a subproject, the project lifecycle validator shall require a nonempty prefix of its parent's roles with matching identities, capabilities and account caps at every position.
        - 11.5.4. When deriving worker account admission inputs for a project root, the admission projection shall map each configured role to its zero-based role index, resolved label and configured account cap.
        - 11.5.5. Where the project lifecycle profile applies, the import validator shall require exactly one unconditional policy with at least one role on each project and subproject term.
</requirements>

The project lifecycle profile in 11.5 is provisional under FORGE-250. See the [configuration evidence](COMMENTARY.md).
