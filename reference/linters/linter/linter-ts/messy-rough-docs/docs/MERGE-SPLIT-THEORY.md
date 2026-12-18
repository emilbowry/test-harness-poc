---
title: "merge/split theory — families, natural transformations, and why the two layers normalize in opposite directions"
date: 2026-06-11
status: discussion record; derived theory — amends no grammar production and no rule
---
<merge-split-theory>

# Merge/Split Theory Notes

<provenance>

## Provenance

These notes record an author-led discussion seeded by the author's comment at the bottom of `src/lints/no-optional/no-optional.types.ts`. That comment carries the **exact original snippet** on `unify-natural-transformations`, verbatim — it is the primary source. What is lost is the lint's **reference implementation** (the code). Derived accounts of it exist elsewhere, but they are AI regurgitations of interpretations of this same snippet, so they must not be searched for, trusted, or reconstructed: the snippet outranks anything claiming to implement it. Nothing here is binding law: it is theory agreed in discussion, written down so the reasoning is not re-derived from scratch.

</provenance>
<seed-family>

## 1. The seed: four siblings, one family

The four finding aliases in `no-optional.types.ts` differ at exactly two literal positions each (the construct text and the rewrite text). They are therefore instances of one undeclared family, collapsible to a spec table plus two indexed families:

- **The collapsed form:**

    ```ts
    type TNoOptSpec = {
        member: ["optional member modifier on a product field", "make the field total; model absence as a named union case"];
        mapped: ["optional modifier on a mapped type", "drop the modifier; a mapped product is total over its keys"];
        partial: ["Partial reference mints phantom variants", "declare the intended variant as its own total named type"];
        map: ["builtin Map type hides an unproven key domain", "map a declared literal-union key domain to values by name"];
    };
    type TNoOptKind = keyof TNoOptSpec;
    type TNoOptFinding<K extends TNoOptKind, TPath extends string> =
        TFinding<INode<TPath>, TNoOptSpec[K][0], TNoOptSpec[K][1]>;
    type TNoOptStep<K extends TNoOptKind> =
        <TPath extends string>(...args: TNodeArgs<TPath>) => TNoOptFinding<K, TPath>;
    type TNoOptSteps = { [K in TNoOptKind]: TNoOptStep<K> };
    ```
<!-- Actually I dont think this is correct, an agent editted my example for readability but im sure that TNoOptSpec is invalid -->

Even the current export names are computable — a mapped type with key remapping (`as` over a template literal applying `Capitalize` to the kind) reconstructs them mechanically — which confirms the four longhand declarations carry zero information beyond the table.

</seed-family>
<pi-presentations>

## 2. Pi as record vs Pi as function

Two indices are in play and they behave differently:

- The **kind** index ranges over a finite written union. There the record presentation (mapped type) and the generic-function presentation are interchangeable, and the record is operationally stronger: totality over the kind domain is structural (adding a kind to the spec reds every consumer until it is completed), and the key at each use site is written rather than inferred — the written-judgment preference.

- The **path** index ranges over all of `string` — not enumerable, so no record presentation exists; the quantified arrow is the only available spelling of that Pi.

So the unified object is mixed: a finite Pi (record over kinds) whose components are infinite Pis (functions over paths). "A Pi-type and a function type are the same" holds logically; the language simply refuses the record presentation past finite index sets, and that refusal is what forces the longhand in the first place.

</pi-presentations>
<schema-not-arrow>

## 3. Unify the schema, never the arrow

All four steps share the same source (`TNodeArgs<–>`) and differ only in target (`TNoOptFinding<K, –>`); each is natural in `TPath` (the body cannot inspect the path — parametricity supplies naturality). But they do not merge into one arrow: a single transformation into the product of all targets would emit every finding from every node, which is wrong — each arm matches different forms. What unifies is the schema: a kind-indexed family of transformations, i.e. `TNoOptSteps` above.

The knock-on is canonical: typing a term file against that record forces the implementation to be a dispatch record over written kind keys. The type-level unification induces the sanctioned term-level dispatch form by construction.

</schema-not-arrow>
<missing-family>

## 4. The missing-family gap

The existing merge-detecting checks cover exactly the zero-judgment cases:

- Dedupe fires on **empty residue** — exact structural duplicates; no name is needed.

- The family-instance arm fires when the family **already exists** — the name is already minted; the rewrite is pure projection (a written instantiation).

The case that falls through is the one above: several siblings that jointly witness a family nobody declared. The mechanical sketch is anti-unification — compute the least general generalisation of sibling aliases; if it differs from each instance only at positions fillable from a finite literal table, report an undeclared family, with the rewrite "declare the family; re-express each sibling as a written instantiation" (the endpoint is one spec table, the indexed families, and one-line projections where named aliases are wanted, which is the already-sanctioned instantiation form).

Open author decisions, deliberately not defaulted: the instance threshold (two siblings sharing a shape can be coincidence; four with literal-only residue is a family — where the line sits is a judgment), the scope (same file, same unit, whole program), and the family's name — which only the author can mint. The check belongs to the graph layer and is report-flavoured, for the reasons in §6.

</missing-family>
<term-omission>

## 5. Why the term-level unification is omitted (forced, not provisional)

The complexity rules use the **function as the unit of account**. Merging bodies merges accounting units: a body parametrised over kind carries the sum of the arms' complexity, so either the cap rises (weakening it for every function in the program) or the unified form is permanently red. The type-level unification has no analogous cost because what it factors out is data, not control — a spec table is an inert literal table, each cell independently checkable; compressing data entangles nothing, compressing control entangles everything it merges.

The boundary criterion is the same anti-unification test one level down — anti-unify the **bodies**:

- Residue only in **literal positions** (the bodies are identical except for embedded constants): unification strictly reduces complexity — the residue moves into the spec table or an argument, one body replaces several, nothing branches. Safe.

- Residue in **control positions** (the merged body would need a branch on the kind): do not unify; keep separate arms in a dispatch record. The branching is exactly the complexity the per-function caps exist to surface, hidden inside one signature.

Rule commutation also forces the omission independently: a term-merge prescription ("merge these functions") points opposite to the complexity rules' prescription ("split this function"), and rules whose rewrites fight are banned. So any landed unification check scopes to the type layer, and any term-level prescription it emits says "dispatch record of separate arms" — never "one parametrised body".

</term-omission>
<floor-ceiling>

## 6. Split has a floor; merge has a ceiling — and the ceiling is degenerate

Splitting is well-founded: every split strictly shrinks the pieces, and the descent stops at the grammar's closed productions — the floor is supplied by the law itself. That is why complexity rules are derivable: a local measure, a witness you can point at, a rewrite that only rearranges material already written, and an objective terminus.

Merging has none of that. Anti-unification is total — any two types whatsoever have a least general generalisation — so the ascent never stops on its own; it climbs until everything unifies at the trivially general point, and the top of that lattice is `unknown`. Unrestricted merging terminates at the banned wide atom. Any stopping point short of the top is a judgment, not a derivation.

The rewrites also differ in kind. A split prescription is destructuring: cut here — the output is determined by the input. A merge prescription must **mint a name**: the family does not exist yet, so completing the rewrite means inventing the spec type, choosing the index vocabulary, deciding the table's shape. Name-minting is an author act; a linter inventing nominal structure on its own initiative is exactly the move the fiat-nominal ban polices. A merge rule can detect but structurally cannot prescribe; its finding necessarily ends in "author decides".

Hence the roster's boundary, which already sits on this line: merge-detection is admitted exactly up to the point where the rewrite stops being mechanical (empty residue, or pre-existing family). The missing-family check would be the first rule whose rewrite requires authorship — a difference in kind, not degree.

</floor-ceiling>
<co-limits>

## 7. (Co)limits

In the generalisation order (instance below generaliser), unification computes meets and anti-unification computes joins.

A declared family is a **limit**: the mapped record over a finite kind set is a product, and each sibling is recovered as a projection — limits ship their projections for free, which is why instantiation is mechanical and why the family-instance arm can be a derivable rule.

Finding the family is the **colimit** move, and it carries the standard catch: joins in this lattice always exist, they are just mostly worthless, and the universal one is the top. `unknown` is the terminal object — the cocone over everything — and the unknown-ban is, in this language, exactly "no taking the lazy colimit". A limit's universal property gives you the arrows out; the worth of a colimit depends entirely on choosing the right diagram — which siblings belong together, what the index is, what it is called. Diagram choice is the author act. The law can verify any cocone written down; it cannot choose which one deserves to exist.

</co-limits>
<one-iso-two-normal-forms>

## 8. One isomorphism, two normal forms

Product regrouping — `A*(B*(C*…))` to `A*X` — is sound for the coherence reason: all rebracketings of a product are canonically isomorphic, and the space of choices is contractible; there is no information in the brackets. So the type-layer rule that looks like a complexity cap caps nothing — the content is identical on both sides of the iso. It is a normal-form rule: among iso-equivalent presentations, pick the one where every written compound carries a name. Derivable, because the cut points are already written and every choice is canonically equal to every other.

The function-side merge rides an equally canonical isomorphism — currying over a finite index:

$$
\begin{equation}
(A \times K \to B) \;\cong\; (A \to B)^{K}
\end{equation}
$$

The merged kind-dispatching function and the record of separate arms are the same object, exactly as canonically as the rebracketed products are. The asymmetry is therefore not mathematical; it is which side of the iso each layer declares normal:

- **Types normalize toward the merged side.** A bigger named type is an asset: more shared structure under one name means more the checker enforces at every use site, more written instantiations, more dedupe leverage.

- **Terms normalize toward the split side.** A bigger body is a liability: control per unit is what the complexity budget prices, and the merged presentation sums the arms into one accounting unit.

Same move, opposite gradients: merging compounds whatever the layer is made of — checkable structure for types, verification obligation for terms. The law maximizes written type structure and minimizes per-unit control, so it picks opposite ends of the same isomorphism on the two layers, on purpose.

This also closes the loop with §6: when an iso links two **written** presentations (the associator; currying with the index and the arms already written), the choice is contractible and the law just picks a side — derivable in both directions. The moral region begins exactly where the diagram is unwritten.

</one-iso-two-normal-forms>
</merge-split-theory>
