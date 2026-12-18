<grammar-and-algebra id="grammar-and-algebra">

# Requirements grammar and algebra

**Working draft · 17 December 2026**

Start with the [submission experiment](experiment/README.md) to see how the grammar fares against the benchmark. It connects [a full trial specification](experiment/requirements.md) to [one hand-derived test definition per case](experiment/tests.md). The shorter example in this chapter remains the starting point.

The [reverse derivation](experiment/reconciliation.md) starts with a test that accepts a constant payload. It traces the missing relationship back to a requirement, derives a stronger type, then challenges the new tests with a different constant.

Two tests pass. One establishes that the worker selected a valid task. The other establishes that the wizard displays details for a valid task. The worker selected B and is looking at A. What was the author expecting the parent requirement to add?

One answer is a single binding. Both children must establish their claims about **the same task in the same interaction**. If each returns only a Boolean, the parent has lost the information needed to make that judgement.

This draft asks how far three mechanisms can take us. The hierarchy binds a context. A modifier selects the cases in which a promise applies. Typed variables describe the participants and the promise. The proposal is to interpret every node with the same [composition rule](02-composition.md#tree-rule).

We keep the [archived EARS forms](../../../../archive/requirement-standards.md) and propose a test for any interpretation of them. **Permuting siblings and updating their printed indices must preserve the meaning of the specification.** The worked example deliberately uses a type before its definition. [Behavioural order](02-composition.md#order) follows from the relationships the author has specified.

<reading-guide id="reading-guide">

## How to read the draft

| Part | Question | Worked example |
| --- | --- | --- |
| [1. From a sentence to an obligation](01-grammar.md) | What does each grammatical position bind, and where does its meaning come from? | A draft type defined outside the form's subtree |
| [2. Composing requirements](02-composition.md) | What does a parent add, and how can we recover sequencing? | A wizard, a length check and overlapping submissions |
| [3. Deriving experiments and evidence](03-generation.md) | What can the generator derive, and what must a target let us control or observe? | A retry, a late failure and two drafts with identical wire text |
| [4. Case-by-case assessment](04-test-case-matrix.md) | Which benchmark claims follow and what is missing? | Every experiment in [the original test cases](../../../../test-cases.md), with the PoC selection marked |
| [Worked Markdown](submission.md) | What does an author write? | All five forms, a forward reference and a reused transformation |
| [Experiment](experiment/README.md) | Can the same grammar carry the missing laws? | A larger specification, provisional choices and counterexamples covering all nine families |
| [Postscript — What should the grammar constrain?](postscript.md) | Which parts of test generation can we prove once across implementations? | The FIFO linter experiment, tagged strings and the limits of decidability |
| [Test classes and defect detection](test-classes-and-defect-detection/README.md) | Which defects can survive the combined types, lint rules and tests? | Four boundary checks that settle eligibility under explicit assumptions |
| [Metaplanning with evolving requirements](metaplanning-and-requirements/README.md) | How much human and computational effort does it take to reach the same product state? | Editing a draft after a failed submission, checking a plan and tracing dependencies across 35 clauses |

In [the source](submission.md) each sentence is ordinary Markdown. Its opening tag carries one requirement ID and two or three variable references in reading order. The [vocabulary](01-grammar.md#vocabulary) gives those references their meaning. A preview can hide the tags and still show the entire requirement.

The mathematical rules and case assessments describe a design. They make no claim about an existing parser, a mechanised proof or a passing application.

</reading-guide>
<purpose id="purpose">

## What the specification is for

An independently authored specification should tell us which behaviours any implementation must exhibit, which choices remain open and what would distinguish a violation. We should be able to change language, platform and internal representation while retaining that judgement.

- We can discover gaps in the contract by following this loop in either direction.

    ```text
                             Requirements
                            ↗            ↘
                 Implementation          Domain types
                        ↑                      ↓
                     Bindings              Formal laws
                            ↖            ↙
                                 Tests
    ```

For example, a handwritten type might exclude empty drafts. Attempting to generate a test for rejection then exposes the missing raw input domain. An existing client that accepts only nonempty drafts gives us a case to investigate. The reviewed requirements determine where rejection is due.

**Discovery can proceed in every direction. Authority remains explicitly directed.** Each translation should explain the obligations it preserves and justify every restriction it introduces. The [earlier derivation argument](../extension-of-requirement-test-framework/05-derivation-and-reconciliation.md#comparing-two-specifications-before-running-a-target) gives a way to challenge two independent readings before running a client.

</purpose>
<division-of-work id="division-of-work">

## The proposed division of work

| Source of meaning | Contribution |
| --- | --- |
| Hierarchy | Which witnesses are in scope, which obligations must hold together and where a connection between siblings belongs |
| Modifier | Which instances, occurrences, intervals, decisions or configurations activate an obligation |
| Typed variables | What is being discussed, the domain, the invariant, the possible consequences and the evidence they require |
| Generation policy | How extensively to search the permitted domain for distinguishing inputs and histories |
| Target binding | How to supply an input or acquire an observation in a particular environment |

The first three rows determine the meaning of the specification. Changing a sample budget or replacing a native binding must leave that meaning intact.

Our initial target is deliberately extrinsic. A function can be invoked with a supplied input and its return collected. The harness can also arrange an environment, control another participant and observe effects. A requirement about what a receiver obtained survives replacement of the HTTP client. An assertion about which private helper the client called can remain in a unit test.

</division-of-work>
<review id="review">

## Questions for review

1. Can we account for every inherited constraint by pointing to a binding in the enclosing scope?
2. Can a parent distinguish two histories for which all its children give the same verdict? If so, what evidence must survive?
3. Can we exhibit a necessary distinction that the three mechanisms cannot express, even with the relevant variables defined?
4. Can we derive the difficult experiments without concealing a handwritten procedure inside a variable definition?

The [case table](04-test-case-matrix.md) records each proposed interpretation, how to construct a witness and what a judge would need to observe. Its [worked change](04-test-case-matrix.md#change) shows how adding a transmission law would settle part of the benchmark while leaving request multiplicity open.

</review>
</grammar-and-algebra>
