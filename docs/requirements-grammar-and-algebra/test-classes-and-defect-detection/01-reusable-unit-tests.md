<reusable-unit-tests id="reusable-unit-tests">

# 1. Reusable unit tests

[Overview](README.md) · [Next — Reading coverage backwards](02-reading-coverage-backwards.md)

Suppose a developer has to test a sanitiser on three platforms. The requirements already identify the raw input, the transformation, the character to trim and the observations that matter. Each platform has a way to call the function. What remains for the author of a unit test to write?

Consider two attempts to check idempotence.

```text
first  = sanitise(input)          first  = sanitise(input)
second = sanitise(first)          second = sanitise(input)
expect second == first            expect second == first
```

Both invoke the function twice. Both can cover exactly the same lines. With a pure deterministic function and ordinary string equality the second check compares the result with itself, provided the calls return. It tells us nothing about idempotence.

Try a sanitiser that removes at most one U+0020 space from each end. For `"  hello  "` the first application yields `" hello "` and the second yields `"hello"`. Over the [29 recorded direct inputs](../../../../../test-harness-poc/evidence/README.md), the left check exposes five failures. The right check exposes none. This is a calculation using a deliberately faulty transformation on the recorded inputs.

Ordinary mutation testing gives us those numbers. **The linter's contribution comes earlier.** It can examine which value supplies the input to the second call. A restricted authoring language can go further and supply the wiring itself whenever the author selects `Idempotent`.

<description id="description">

## Write a property once

Distinguish a primitive such as equality, a property constructed from primitives, its application to a production operation, and an individual witness. In the following sketch, changing the target requires another binding. Adding another spelling requires another value.

```text
Property     Idempotent(f)  =  for each x, compare f(f(x)) with f(x)
Domain       RawDraft       =  finite sequences of Unicode scalar values
Witnesses    "", "  hello  ", "a  b", "\u00A0a\u00A0", …
Bindings     sanitise ↦ React export
             sanitise ↦ Kotlin export
             sanitise ↦ Swift export
Observation  exact sequence of returned scalars
```

Applying `f` twice requires its first result to be a legal second input. In this example a clean spelling can be read as a raw draft. For a wire encoder returning bytes the same construction may be ill-typed. That is a useful discovery about the proposed law.

A small initial language could use typed values, fixtures, operation references, application, projection, composition, comparison and quantification over supplied data. The following patterns can share those parts.

| Property | Construction | Information to retain |
| --- | --- | --- |
| Exact answer | $f(x)=y$ | Independent source of $y$ |
| Rejection | $f(x)\in E$ | Raw input and permitted failure class |
| Preservation | $\pi(f(x))=\pi(x)$ | Projection and input identity |
| Inverse | $g(f(x))=x$ | Direction and domain |
| Independence | $f(x,a)=f(x,b)$ | What may vary and what must remain fixed |
| Transition | $f(s,x)=(s',y)$ | Starting state, output and resulting state |
| Effect | $P(\mathrm{effects}(f,x))$ | Observer, identity and extent of the capture |

Within this language we can check for unused fixtures, repeated computations, conflicting exact answers for the same deterministic call and expectations computed by the very operation being tested. Each rule needs its own assumptions. Two calls to a clock can be a meaningful experiment. Three examples of unchanged text suggest preservation, but supply no authority to require it of every string.

</description>
<binding id="binding">

## Where a requirement reaches an internal function

Requirements and variables already have stable identities in the [grammar](../01-grammar.md#compact-references). An outer tag can reference a compound definition. For example, `gate` can denote a comparison whose arguments are the scalar count of the trimmed draft and two bounds. The hierarchy binds the edit involved. Following the references recovers the calculation. A test application can point at the same construction and supply a production binding.

That distinction survived the [isolated conversion of eight XML clauses](../../../../../test-harness-poc-review-response.md#the-outer-tag-preserves-the-structure-we-intended). The 20 vocabulary entries preserved occurrence aliases. Expanding the references reproduced the original resolver input, and a change to the maximum reached five consumers. This demonstrates what the representation can carry for that example. An interpreter that supplies its own constant can still lose the dependency.

Suppose the public operation is $g(f(x))$ and the product promise is $R(x,g(f(x)))$. If we have an independent specification of the downstream operation $g$, a valid constraint on an intermediate answer $y$ is

$$
\begin{equation}
R_f(x,y)=R(x,g(y)).
\end{equation}
$$

For `"a😀b"` a scalar counter returns three and a UTF-16 counter returns four. Both values lead to an eligible draft. If eligibility is all the caller requires, the derived check on the intermediate value accepts both. A separate unit invariant can still demand three. If the form must also **display the exact count**, that obligation supplies an independent reason to test the distinction at the product boundary.

This gives a useful rule for automated mapping. A compatible type nominates an operation. Its role in the composition determines which law we can justify applying to it. Testing `string → string` functions against a trimming law is useful for discovery. Failing that trial becomes a defect only for a function contracted to trim.

</binding>
<execution id="execution">

## How much native test framework remains?

A pure description can specify an effectful experiment. The linter's idea of pairing a suspended function with its dependencies, `[function, deps]`, illustrates the separation. Creating the pair can be pure. The pair alone cannot rule out a hidden read of global state when the function runs.

```text
Construct    fixture and arguments
Execute      call the bound operation and gather observations
Judge        apply the declared predicate to the arguments and evidence
```

For example, supply a recording mail service, invoke a notification function and ask whether the service received exactly one particular request. The runner creates and resets the recorder. The judge consumes a list of calls. That establishes interaction with the supplied dependency. Delivery to a real recipient would require other evidence.

| Responsibility | Where it can live |
| --- | --- |
| Discovery, grouping, parameterisation and reporting | Derive from the property, bindings and witness collection. |
| Matchers and snapshots | Compare the declared projections using shared predicates. |
| Setup, mock behaviour, spies and clocks | Supply fixture values, dependency implementations and observations where the operation exposes them. |
| UI histories, external requests, retries and controlled scheduling | The requirements harness already has a reason to manage these experiments. |
| Calling a native operation, isolating state, collecting coverage | Platform bindings and native instrumentation remain necessary. |
| Private objects, callbacks and implementation-specific asynchronous effects | Require explicit native support when the shared interface cannot express them. |

The proposal is to author descriptions in TypeScript and let the F* harness interpret them alongside the constructions derived from requirements. The platform executor accepts an input and returns an output. The harness owns the continuation, extra observers and verdict. Type erasure still leaves a need for runtime representations of sums, strings, errors and identities. No expected result has to enter the target, and no native test source has to be generated per case.

Maintaining a calling convention across languages is a smaller undertaking than reproducing each compiler's rules for scope, overloading, effects and type equivalence. That advantage has a boundary. A claim about the absence of hidden dependencies in Swift still needs evidence about the Swift implementation.

An alternative worth evaluating for the **linter itself** is an Idris 2 implementation. Extend the [well-typed interpreter](https://idris2.readthedocs.io/en/latest/tutorial/interp.html) with an effect index, giving a representation such as `Expr context result effect`. A front end establishes membership in the supported fragment. Normalisation compares constructions in that fragment. A separate proof justifies each family of rewrites. Analysing the typed construction before erasure retains information that compiled TypeScript may no longer carry. No choice of host language proves that a front end translated a source program faithfully.

</execution>
<maintenance id="maintenance">

## What still needs maintenance?

The earlier [three test lifetimes](../../extension-of-requirement-test-framework/04-forge-orchestration.md#three-test-lifetimes) distinguish feature evidence from ongoing protection. Splitting a test into parts changes what we need to retire.

| Keep | Reconsider when the implementation changes |
| --- | --- |
| Versioned primitives and parameterised laws | Which operation, arguments and observations instantiate each law |
| Witnesses and why they distinguish a fault | Whether their preconditions are still reachable |
| Historical results, coverage and source revision | Which checks actually run against the current revision |

Deleting an internal helper can retire its mapping while leaving every primitive available. Changes to the meaning of a law still require review and versioning. A retained witness without an active binding supplies no current protection.

The hypothesis is **decreasing marginal authoring effort**. As the application grows, a new feature should more often need only an application of an existing property. If a whole class also has a justified witness generator, the author may avoid choosing cases too.

Track new primitive definitions, new properties, manual binding changes and review time per comparable increment of covered behaviour. Record generated applications separately. A falling number of new primitives per covered line is encouraging, but a growing list of hand-maintained mappings could consume the entire saving. The strongest test of the idea is whether an ordinary change increasingly needs only a checked remapping.

</maintenance>
</reusable-unit-tests>
