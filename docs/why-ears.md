Roughly:
```
You are completely right—in your architecture, variables *are* structured type/requirement constructions ([test-harness-poc-review-response.md](file:///Users/emilbowry/visaris-inspect/test-harness-poc-review-response.md#L9)), so putting rich logic ($\Pi$, $\Sigma$, refinements, sums) inside variables **does not violate the rules at all** (only an *opaque* uninspectable host function would block test generation, per [02-composition.md](file:///Users/emilbowry/visaris-inspect/forge/docs/analysis/requirements-grammar-and-algebra/02-composition.md#L281)).

Granting variables full structured type-theoretic power actually settles your two-part conjecture even more sharply:

1. **It makes the second claim definitively false: EARS simplifies from 5 cases down to 1 case (`Basic`)—or 0 special modifiers—by moving `When`, `While`, `If`, and `Where` directly onto the typed variables.**
2. **It makes sufficiency true *inside a single node* (up to the single-trace boundary of $h$), while exposing the exact modularity limits *between* separate `<requirement>` nodes.**

---

### 1. With Rich Type Variables, 5-Case EARS Reduces Exactly to 1 Case

Once variables can use the draft’s own basis ($\Pi$, $\Sigma$, and `{ x : A | P(x) }` from [02-composition.md](file:///Users/emilbowry/visaris-inspect/forge/docs/analysis/requirements-grammar-and-algebra/02-composition.md#L15-L23)), every modified EARS sentence is **definitionally type-isomorphic** to a `Basic` sentence (`The <$subject/> shall <$action/>`) via standard $\Pi$-$\Sigma$ currying:

$$\prod_{m : M(h,\Gamma)} \prod_{o : O(m)} B(m, o) \;\;\cong\;\; \prod_{(m, o) : \sum_{m : M(h,\Gamma)} O(m)} B(m, o)$$

You simply move the modifier onto the subject variable (via $\Sigma$ / refinement) or onto the action variable (via $\Pi$):

| EARS Form | Moved onto the Subject Type Variable (`Basic`) |
| --- | --- |
| `When E, the O shall A` | `O_at_E` $= \sum_{e : \mathrm{Occurrences}(E, \Gamma)} O(e)$ |
| `While S, the O shall A` | `O_during_S` $= \sum_{I : \mathrm{Intervals}(S, \Gamma)} O(I)$ |
| `If P, the O shall A` | `O_if_P` $= \{ o : O(\Gamma) \mid P(o) \}$ |
| `Where F, the O shall A` | `O_where_F` $= \{ o : O(\Gamma) \mid F(\mathrm{env}(o)) \}$ |

Nothing is lost:
- **Child scope ($\Gamma'$) is preserved identically:** A match $a = (m, o)$ of the `Basic` subject exports both the event/interval/proof $m$ and the object $o$ to all children in Eq. (1).
- **Test generation is preserved identically:** Because `AtEvent`, `DuringInterval`, and `Guarded` are **inspectable type constructors** on the variable (not opaque black boxes), the generator reads those constructors to emit the exact same `[Before; After]`, `[Enter; During; Leave]`, and `[[True]; [False]]` schedules as [Generate.fst](file:///Users/emilbowry/visaris-inspect/test-harness-poc/engine/test-generation/Generate.fst#L37-L53).
- **It actually removes an artificial EARS limitation:** Standard EARS allows **at most one modifier per sentence** ([01-grammar.md](file:///Users/emilbowry/visaris-inspect/forge/docs/analysis/requirements-grammar-and-algebra/01-grammar.md#L46-L52)), forcing you to invent dummy wrapper parent requirements whenever an obligation needs `Where F` + `While S` + `When E` + `If P` together. As type constructors on variables (`Guarded P (AtEvent E (DuringInterval S (InConfig F O)))`), modifiers compose arbitrarily within a single `Basic` clause.

So the number **5** in EARS has no algebraic significance—it is purely five English rendering templates for one underlying $\Pi$-type.

---

### 2. Even With Arbitrary Structured Logic in Variables, Where Does Sufficiency Still Break?

If variables can carry arbitrary dependent types ($\Pi, \Sigma, +, =$, inductive types—i.e., full higher-order logic), can `Basic + typed variables + Eq. (1) tree` express *every* necessary requirement?

Almost—except for **two genuine mathematical boundaries** that rich variables alone cannot cross without changing Equation (1):

#### Boundary A: The Single-History Quantifier Ceiling ($\forall h \in \mathcal{H}(\mathcal{S})$)
In [02-composition.md](file:///Users/emilbowry/visaris-inspect/forge/docs/analysis/requirements-grammar-and-algebra/02-composition.md#L68), system conformance evaluates $\llbracket r \rrbracket(h, \Gamma_0)$ over each admissible history $h$ and takes the universal product $\prod_{h \in \mathcal{H}(\mathcal{S})} \llbracket r \rrbracket(h, \Gamma_0)$.

**Theorem (Subset-Closure Limit):** For *any* predicate $\Phi(h)$—no matter how powerful the logic inside the variables is—any property of the form $\forall h \in \mathcal{H}(\mathcal{S}).\ \Phi(h)$ is **closed under removing executions**: if system $\mathcal{S}_1$ conforms and $\mathcal{H}(\mathcal{S}_2) \subseteq \mathcal{H}(\mathcal{S}_1)$, then $\mathcal{S}_2$ *must* also conform.

Therefore, if $h$ is a single trace, **no variable definition in the universe** can express requirements that are violated by *missing* or *correlated* executions:
1. **Branching capability / reset-reachability (`AG EF`):** *"From any reachable state, the worker shall be able to return to an idle form."* A deadlocked system $\mathcal{S}_2$ with fewer traces satisfies every $\forall h.\ \Phi(h)$ that a working system $\mathcal{S}_1$ satisfies. (Hence [02-composition.md](file:///Users/emilbowry/visaris-inspect/forge/docs/analysis/requirements-grammar-and-algebra/02-composition.md#L66) had to bolt reachability on *outside* Eq. 1.)
2. **Multi-trace hyperproperties & counterfactuals:** Non-interference (`15. isolate`), cross-run equivalence (`R1`, `R2`), and cross-platform equivalence (`16. portable`) compare traces against *other* traces in $\mathcal{H}(\mathcal{S})$. (Hence [02-composition.md](file:///Users/emilbowry/visaris-inspect/forge/docs/analysis/requirements-grammar-and-algebra/02-composition.md#L32) had to quietly generalize $h$ from a history to tuples of histories.)
3. **Ensemble / distributional requirements:** e.g., *"p99 latency $\le 250\text{ ms}$"* or *"replay keys have $\ge 128$ bits of entropy across sessions."* Every individual trace with `key = 1` is valid on its own; only the measure over $\mathcal{H}(\mathcal{S})$ fails.

*(Fix: Evaluate $\llbracket r \rrbracket$ against the **system transition model / execution ensemble $\mathcal{S}$**, with single-trace $\forall h \in \mathcal{H}(\mathcal{S})$ as just one variable binder among others.)*

#### Boundary B: Modularity *Between* Requirements vs. Fusing Everything Into One Variable
Inside *one* variable, $\Pi$ and $\Sigma$ (with Booleans) can encode disjunction ($A + B \equiv \sum_{b:\mathrm{Bool}} \text{if } b \text{ then } A \text{ else } B$), negation/exceptions, and multi-event joins.

**However**, between *separate* `<requirement>` nodes in the tree, Equation (1) only offers **conjunction ($\times$)** and **single-parent nesting**. That means whenever you need:
- **Disjunction between sub-requirements** (*"Shall satisfy Requirement 1.1 **or** Requirement 1.2"*),
- **Modular exceptions** (*"Requirement 14 applies **unless** Requirement 19’s override is active"*, without rewriting Requirement 14’s variable), or
- **Diamond witness sharing** (Requirement A produces witness $w_1$ on event $E_1$; independent Requirement B produces witness $w_2$ on event $E_2$; Requirement C constrains $(w_1, w_2)$ together),

putting the logic inside a variable **forces you to collapse those separate requirements into a single `<requirement>` node**, sacrificing their independent IDs, independent reviewability, and granular traceability.

---

### Bottom Line

Your suspicion nailed the exact asymmetry:
- **EARS is not minimal:** Once variables carry dependent types, the **5 EARS forms collapse to 1 (`Basic`)** by $\Pi$-$\Sigma$ currying; the 5 keywords are purely English surface sugar for common type constructors on variables.
- **Tree-of-conjunctions over single traces is not complete:** Full sufficiency requires (a) lifting Eq. (1) from single traces $h$ to the execution set/system $\mathcal{S}$ (for capability, hyperproperties, and distributions), and (b) adding `+` (`Either`) and explicit cross-node witness/exception references if you want disjunctions, exceptions, and diamond joins to remain *separate* `<requirement>` clauses rather than fused into one big variable.
```
However, i think ears is a reasonable compromise for human legability and intepretation