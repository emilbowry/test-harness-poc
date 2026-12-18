
**"Trait" definition**
> **Atomic Trait (at a static state):** One conjunctively irreducible `(Scope, Condition → Observable Assertion)` pinned at a declared observer boundary, ruling out at least one plausible counterfactual.

Consider the four bounds.


**A. The Variable Capacity Floor ($\ge 1$ bit, irreducible)**
For a **variable** $V$ (an axis along which systems can differ):
- **Hard floor = 1 bit** ($|V| \ge 2$ distinguishable states, e.g. `present / absent` or `behavior A / behavior B`). Below 2 states ($0$ bits), it's a constant — it cannot record change across the four states.
- **Irreducibility, not just cardinality:** A variable with 3 mutually exclusive modes (say, `local-only | server-wins | merge-notes`) has capacity $\log_2 3 \approx 1.58$ bits, yet it is still **one** atomic variable because it cannot be factored into an independent Cartesian product $V_1 \times V_2$.

**B. The Framing / Proposition Floor (structural description-length floor)**
A bare bit (`1`) encodes nothing until you say *what it is a bit of*. Even a 1-bit fact has a non-zero structural floor — it must be a **closed falsifiable proposition**:

$$\big(\text{Subject / Scope},\;\; \text{Condition / Trigger},\;\; \text{Observable Assertion}\big)$$

Remove any of the three and you drop below the floor of a fact:
- Drop the **assertion** → you just have a topic/noun (*"Inspection notes"*, 0 bits of constraint).
- Drop the **condition** → ambiguous/unfalsifiable (*"Notes are retained"* — across rework? across sign-out? after explicit deletion?).
- Drop the **scope** → untethered predicate.

Note that this also stops the splitting of an implication $A \implies B$ into $A$ and $B$: the arrow itself *is* the minimal constraint.

**C. The Observer-Boundary & Counterfactual Floor (usefulness floor)**
A fact carries useful information only if it:
1. **Rules out at least one plausible counterfactual** ($P(R) < 1$ among realistic builds, bugs, platforms, or historical states — something an engineer, agent, or migration could plausibly get wrong or do differently).
2. **Is falsifiable at a declared observer boundary**, so it survives behavior-preserving refactors.

Consider the`Experiment` state:
- If the only observer is the **end-user UI**, then *"refactor Swift into a shared worker"* encodes **0 bits** on iOS (identical user behavior) — yet it's clearly a real trait of `Experiment`!
- So the lower bound is always **relative to the declared observer layers** — e.g.:
  1. **User-behavioral layer** (what flows/invariants hold on Android, Historic iPhone, New iPhone, Web)
  2. **Data / Sync contract layer** (persistence, wire/schema invariants)
  3. **Architectural / Platform-sharing layer** (e.g., worker logic shared in Swift vs. duplicated per platform)
- Anything *below* the lowest declared observer boundary (e.g., renaming a local variable, splitting a private helper) is implementation noise, not a trait.

**D. The Conjunctive Atomicity Floor (where splitting stops)**
Think of a static codebase state $S$ as a conjunction of traits:

$$S \equiv T_1 \land T_2 \land \dots \land T_n$$

A fact $T$ sits **above** the lower bound if it can be factored as $T \equiv A \land B$ where $A$ and $B$ can **hold, fail, or change independently**. It hits the **atomic floor** when no further conjunctive split produces independently varying observable pieces.


***

I think this is particularly useful, especially due to me thinking, that requirements and variables might ultimately be instances of the same underlying mathematical construction, with the grammar providing a small set of operations for composing them. A trait provides a nice catch all term, i found "variable" missleading for something at the type level.
Consider the distinction between these two things:
```
Requirement
    id
    modifier
    variable references
    children

Variable
    id
    type
    invariant
    dependencies
```
Fairly sure they're equivalent