<complete-test-classes id="complete-test-classes">

# 3. When are four tests enough?

[Previous — Reading coverage backwards](02-reading-coverage-backwards.md) · [Overview](README.md) · [Next — Which defects can escape?](04-limits-of-defect-detection.md)

The original purpose of restricting the language of production programs was to recover decisions that would otherwise be out of reach. The same idea applies to testing. We can ask which facts about a program would make the results of a few concrete calls conclusive.

Three things have to be specified together.

| Class | Example |
| --- | --- |
| The reusable property and its test construction | Check the two ends of an inclusive interval and the adjacent exterior values. |
| The inputs or histories the cases represent | Drafts grouped by the number of Unicode scalars after trimming. |
| The implementations to which the conclusion applies | Total classifiers whose accepted counts form a single interval. |

The first can save authoring work. The second suggests cases. The third can justify why those cases suffice.

<four-counts id="four-counts">

## Four counts determine the gate

Use the [submission trial](../experiment/requirements.md). Let $S$ remove U+0020 from both ends of a draft and preserve everything else. Let $n(x)$ count Unicode scalar values in $S(x)$. The particular obligation here is

$$
\begin{equation}
\mathrm{Eligible}(x)\iff 1\le n(x)\le5.
\end{equation}
$$

Whether Submit is available also depends on the state of the form. We are considering the eligibility decision alone.

Suppose we have independent evidence of the following facts about a target.

1. It computes the specified $n$ correctly and passes that value to the gate.
2. Its decision is a total deterministic function of that count alone. It has no access to the original spelling, a previous call or another source of variation.
3. The accepted counts are contiguous. If it accepts two counts, it accepts every count between them.

The third fact could follow from allowing only a single interval comparison with fixed bounds. It also admits other implementations for which we can establish contiguity. We have supplied neither endpoint to the implementation through these assumptions.

| Draft | Count | Required result | A faulty interval that escapes if this count is omitted |
| --- | ---: | --- | --- |
| `""` | 0 | Reject | $[0,5]$ |
| `"a"` | 1 | Accept | $[2,5]$ |
| `"abcde"` | 5 | Accept | $[1,4]$ |
| `"abcdef"` | 6 | Reject | $[1,6]$ |

**Sufficiency.** Acceptance of 1 and 5 forces acceptance of 2, 3 and 4. Rejection of 0 settles the only smaller natural number. If any count above 6 were accepted, contiguity with 5 would force acceptance of 6. The fourth test rules this out. Dependence on $n$ alone lifts the result from counts to every raw spelling.

**Necessity.** Each alternative in the last column differs from the required gate at exactly the omitted count. No other count can expose that particular alternative. Every complete suite of individual Boolean calls for this class must therefore exercise all four counts. The spellings can change.

The reusable construction for an interval $[a,b]$ tests $a-1,a,b,b+1$ wherever those counts exist, merging coincidences. At a domain boundary there may be no exterior neighbour. A singleton needs only one positive example. Generating the cases requires a way to construct a raw inhabitant of each requested count.

The proof is conditional. The recorded client runs alone do not establish the three premises. In particular, testing an isolated interval helper leaves its argument at the actual call site to be checked.

</four-counts>
<survivor id="survivor">

## Relax one premise at a time

Allow an arbitrary predicate of the count.

```typescript
return count >= 1 && count <= 5 && count !== 3
```

All four examples pass. The witness `"abc"` refutes the implementation. With independent evidence that all exterior counts are rejected, testing each of 1 through 5 now suffices. Without that exterior guarantee, the implementation could additionally accept an arbitrarily large untested count.

Next, allow the operation to inspect the raw spelling or choose its own unit of measurement.

| Input | Required interpretation | What can still go wrong? |
| --- | --- | --- |
| `"abcd😀"` | Five scalars, eligible | Six UTF-16 units can cause rejection. |
| `"abcde\u0301"` | Six scalars, ineligible | Counting five grapheme clusters can cause acceptance. |
| `"  abcde  "` | Five scalars after trimming, eligible | Counting the untrimmed draft can cause rejection. |

**A requirement can give two inputs the same answer while a permitted implementation distinguishes them.** For example, `"abcde"` and `"abcd😀"` occupy the same required class. Treating either as a representative of both needs an argument about the target.

There is a general test for when this approach breaks down. Suppose that for every raw spelling $x$ the language admits a classifier that gives the correct answer everywhere except $x$. Any suite that omits $x$ then admits that faulty classifier. Over infinitely many spellings, no finite suite of individual calls can be complete. A restriction that rules out such exceptions can therefore change what testing is capable of establishing.

A sufficient hypothesis for one representative per class is that correctness on one member implies correctness on every member. This is a [uniformity hypothesis](https://ethz.ch/content/dam/ethz/special-interest/infk/inst-infsec/information-security-group-dam/research/publications/pub2008/ea-verifying-2008.pdf#page=5). The interval proof uses something more specific. A pass at 1 alone says little about 3. The **joint** results at 1 and 5 justify the intermediate counts.

</survivor>
<static id="static">

## Which facts can static analysis supply?

A requirement can constrain what appears in the source as well as what happens on a call. Even an exact text comparison is useful when the source obligation really is to include a particular declaration.

```typescript
type Submission = {
    revision: Revision
    payload: SanitisedInput
    key: SubmissionKey
}
```

A literal match detects a missing field or changed spelling. It can reject harmless formatting changes. More importantly, the same text can bind `SanitisedInput` to a different definition. The guarantees accumulate only as we establish the next connection.

| Established fact | What remains possible |
| --- | --- |
| The required declaration occurs verbatim. | The used export resolves a different declaration or alias. |
| The binding and its referenced types resolve as required. | An unchecked assertion or foreign input can forge a value. |
| Only checked construction can produce a clean value. | A valid clean value can belong to the wrong edit. |
| The submitted revision supplies the payload. | The transport may encode it incorrectly or send it twice. |

Each row suggests a different check. A type comparison, a unit test on an intermediate value and a receiver observing actual requests can all constrain the same promise. Any one of them may leave a distinction for the others to settle.

</static>
<finite-faults id="finite-faults">

## What the 29 recorded cases establish

The four [saved routes](../../../../../test-harness-poc/evidence/README.md) contain the same 29 direct calls. We took the raw drafts once and compared the specified Boolean decision with five deliberately different calculations. Each column counts differences from the correct answer. Only the first calculation uses the raw text. The others operate after trimming.

| Alternative calculation | Inputs that detect it |
| --- | ---: |
| Count raw scalars before trimming | 7 |
| Count UTF-16 units | 2 |
| Accept counts 1 through 4 | 11 |
| Accept counts 0 through 5 | 3 |
| Accept counts 1 through 6 | 4 |

Here is one selection. A mark means the alternative produced the wrong Boolean.

| Input | Raw | UTF-16 | Reject 5 | Allow 0 | Allow 6 |
| --- | :---: | :---: | :---: | :---: | :---: |
| `" "` | ✓ | | | ✓ | |
| `"abcd😀"` | | ✓ | ✓ | | |
| `"abcdef"` | | | | | ✓ |
| `" hello"` | ✓ | | ✓ | | |

The first three rows detect every alternative. Raw counting and allowing zero still have identical patterns, as do UTF-16 counting and rejecting five. The fourth row separates both pairs. If exactly one of the five faults is present, the results identify which one. The correct calculation has no marks.

Enumerating all subsets of up to four recorded inputs found **16 detecting triples** and **120 distinguishing quadruples**. No pair detected all five and no triple distinguished all six behaviours. These are minima for the recorded pool and the specified alternatives. We modelled the calculations offline. We did not mutate the platform binaries.

The two four-case results are different. The interval theorem covers every gate satisfying its premises, including bounds nobody thought to mutate. This table challenges some of those premises and distinguishes five chosen alternatives. Neither result justifies dropping the other direct cases for preservation, encoding or any other obligation.

</finite-faults>
<completeness id="completeness">

## Generate the challenge to the suite

Write $C$ for the admissible implementations, $r$ for one reviewed obligation and $T_r$ for its generated tests. For the model under consideration, completeness means

$$
\begin{equation}
\forall f\in C.\quad
\left(\bigwedge_{t\in T_r}\mathrm{Pass}(t,f)\right)\Rightarrow f\models r.
\end{equation}
$$

A useful generator tries to refute this claim. For an obligation whose violations have finite witnesses, search for both a surviving program and a history exposing it.

$$
\begin{equation}
\exists f\in C,\ h\in H_f.\quad
\left(\bigwedge_{t\in T_r}\mathrm{Pass}(t,f)\right)
\land\mathrm{Violates}(f,h,r).
\end{equation}
$$

Here $H_f$ contains reachable histories under the agreed environment. A mutation supplies one candidate $f$. A solver over a restricted class may be able to rule out every candidate. An unsuccessful search with a budget leaves the question open.

There is a direct connection to the [coverage experiment](02-reading-coverage-backwards.md#relations). Give every faulty candidate a column and every possible test a row. A complete suite selects rows that hit every faulty column at least once. For diagnosis the selected rows must also give the candidates distinct patterns. The five-column experiment does this for an explicit list. The interval argument proves that four rows hit every faulty column without listing the intervals.

For `count !== 3` we could add a witness, prove contiguity, verify a shared gate or establish the decision directly. Choose the least burdensome justification that preserves the intended implementation freedom. Requiring the target to implement the answer we were trying to establish would make the test argument circular.

The reusable result is the combination of **a generation rule, the conditions under which it is complete, and a way to check those conditions at a binding**. If a condition fails, the cases retain their ordinary value as examples. The universal conclusion no longer follows.

</completeness>
</complete-test-classes>
