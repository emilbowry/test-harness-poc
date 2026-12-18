<requirement-grammar id="requirement-grammar">

# 1. From a sentence to an obligation

[Overview](README.md) · [Next — Composing requirements](02-composition.md) · [Worked requirements](submission.md) · [Case table](04-test-case-matrix.md)

A worker edits a draft. The form checks the length of the trimmed spelling. An author can state both facts in ordinary Markdown. The compiler needs to know which edit supplied the spelling and which definition of length to use. How little extra information can we give it?

<authoring id="authoring">

## The authoring format

Write the requirement **once**, as a numbered Markdown sentence. Wrap it in a single pair of XML tags. The opening tag names the requirement and lists its variables in reading order. Keep the subject, modifier and action in the sentence. A reader of the rendered document should be able to tell what the form must do without seeing any identifiers.

- The opening requirement in [the worked document](submission.md#decide) contains three variable references.

    ```markdown
    <requirement id="decide" variable_1="edit" variable_2="form" variable_3="decision">

    - **1.** When a worker edits a draft, the submission form shall determine whether the edited draft is eligible for submission.

    </requirement>
    ```

- Its first child needs only two.

    ```markdown
    <requirement id="classify" variable_1="form" variable_2="gate">

    - **1.1.** The submission form shall classify this draft as eligible exactly when the trimmed spelling of this edit contains one to five Unicode scalar values.

    </requirement>
    ```

In the file, place the child inside the parent, after the parent's sentence and before its closing tag. The next child defines the spelling that the first child counts. Their common parent supplies the edit.

Follow the [archived Markdown rules](../../../../archive/SKILL.md#appdx-white-space). Put tags on their own unindented lines. Leave a blank line between an opening tag and content, and between content and the next tag. Adjacent tags can occupy successive lines. All prose owned by a node precedes its children. This lets Markdown resume parsing after a raw tag line. A preview that supports raw HTML displays the list and its text. The source retains the machine-readable boundaries.

</authoring>
<sentence-forms id="sentence-forms">

## The surface grammar

Take the sentence forms and indexing conventions from the [archived requirement standard](../../../../archive/requirement-standards.md). Each variable can render as a phrase of several words. Read the variable references in the order in which those phrases occur.

| Form | Sentence | `variable_1` | `variable_2` | `variable_3` |
| --- | --- | --- | --- | --- |
| Basic | `The <$object/> shall <$action/>.` | Object | Action | Omitted |
| When | `When <$event/>, the <$object/> shall <$action/>.` | Event | Object | Action |
| While | `While <$state/>, the <$object/> shall <$action/>.` | State | Object | Action |
| If | `If <$condition/>, the <$object/> shall <$action/>.` | Condition | Object | Action |
| Where | `Where <$feature/>, the <$object/> shall <$action/>.` | Feature | Object | Action |

Every requirement opening tag has one stable `id`. The sentence supplies its printed index and determines its form and the roles of its references. Nesting supplies the parent. A Basic sentence omits `variable_3` entirely. A modified sentence supplies all three. The numeric suffix determines the slot even if the attributes appear in a different order.

**The number of phrases bounds the number of references in the tag. It places no bound on the number of values those phrases can bind.** In [C3](04-test-case-matrix.md#change), one event relates two attempts, their shared submission and a particular failure.

The author may nest clauses to restrict scope. A state examined at an event and an event sought throughout a state quantify over different things. The order of enclosing clauses can therefore matter.

Use one `<requirements>` tree in a document containing requirements. A child's index appends a positive integer and a dot to its parent's index. Siblings have strictly increasing indices in document order. Gaps are harmless. The example emphasises the printed indices so a Markdown renderer preserves them literally. Typography is incidental. Check the index against the tree, then erase it before behavioural interpretation.

</sentence-forms>
<positions id="positions">

## One vocabulary, six positions

Let $\Gamma$ be the bindings available at a point in the tree. A declaration can describe a family of types $T(\Gamma)$. A variable introduces or refers to an inhabitant. A requirement can demand evidence that an inhabitant exists or that an observed value meets a refinement. In this way a requirement can also supply a type for another requirement to use.

- The action of `draft-text` in the example admits the following value type.

    ```text
    Scalar    = { n : Nat | n ≤ 0x10FFFF and n outside 0xD800…0xDFFF }
    DraftText = List Scalar
    ```

Referencing `draft-text` in the edit event brings that definition into scope. It includes the empty sequence. An author who wrote a nonempty type here would remove the very edit that should make the draft ineligible when the worker clears the field.

The same definition can have several uses, subject to a typing judgement at each position.

| Position | What the occurrence must supply | Example |
| --- | --- | --- |
| Object | The subject of the action, with its identity and relevant inputs | The form for the current draft |
| Action | A relation constraining actual behaviour or a construction defining a type | Preserve the draft spelling |
| Event | Identifiable occurrences and the values they bind | An edit of this form, carrying the new text |
| State | A predicate over a history and a point, with a way to identify its intervals | This attempt is awaiting its response |
| Condition | A proposition evaluated at a declared decision point | The reply was retryable and the worker has made no later edit |
| Feature | A proposition about the supported environment or configuration | A standalone sanitiser is provided |

For instance, `Pending(a,t)` can describe a state. An action can be required to establish that state. To use it as an event we must say which occurrence is meant, such as entry into the state. A long interval can contain one entry and many observation points. The role check prevents a compiler from quietly creating a new event at each observation.

An identifier can name the same definition across all these uses. The author must supply any additional operation needed to make a use well typed. Arbitrarily renaming a state to an event would leave that operation unexplained.

</positions>
<bindings id="bindings">

## Names and bindings

The opening tag contains **one declaration and two or three references**. The definition of a variable can live outside the subtree. As a result, a repeated name such as `form` needs just one declaration.

| Identity | Example | How it is obtained |
| --- | --- | --- |
| Requirement | `decide`, `classify`, `clean` | Stable `id` on the opening tag |
| Variable definition | `form`, `strip`, `gate` | Stable name in the shared vocabulary, usable at several sites |
| Use of a definition | `(classify, variable_1)` and `(decide, variable_2)` both refer to `form` | Derived from the requirement ID and the position in this version of its sentence |
| Bound value | Form instance $f$, edit $e$, submission $s$, attempt $a$ | Supplied by the scope and the particular history |

A change from Basic to When moves the subject from the first slot to the second. Use a slot address for diagnostics. A lasting reference to the subject can use the requirement ID and its grammatical role. No extra identifier is needed for each use. Two mentions of `form` alone cannot prove that two calls concerned the same running instance.

<compact-references id="compact-references">

### Where the information went

The compact tags work because a reference can denote a **fully specified construction**. For example, the [definition of `gate`](#vocabulary) includes the lower and upper bounds, the unit of measurement and a reference to the family exported by [`clean`](submission.md#clean). For the edit $e$ supplied by their parent, that family is

$$
\begin{equation}
\operatorname{Clean}(e)=
\{y:\operatorname{DraftText}\mid y=\operatorname{trim}_{0020}(\operatorname{raw}(e))\}.
\end{equation}
$$

A family of arbitrary strings without surrounding spaces would admit the wrong worker's spelling. A count over `raw(e)` would change the decision for `" hello "`. These are different laws even if each action is described informally as a length check.

The compact representation preserves the distinction if the named definitions preserve it. Expanding the names must recover every significant parameter and binding. If one use counts scalars and another counts UTF-16 units, give them distinct definitions or an explicit source for the unit in scope. Collapsing both into an unqualified `length` would discard information. Giving each occurrence its own arbitrary ID would leave the same question unanswered.

</compact-references>
<resolution id="resolution">

### Resolving a reference

1. Read the structural tags in the Markdown source. Ignore quoted examples, inline code and fenced blocks. Record each requirement's leading sentence and children. Check the blank lines, dotted indices and single tree. The prose is Markdown and need not be parsed as an XML document.
2. Collect the requirement IDs and named definitions before resolving any uses. Reject competing declarations. An ID can name a variable definition or the compatible type or relation exported by a requirement.
3. Read the sentence form. Require the consecutive fields for that row of the grammar table. Check the referenced definitions against those roles. Compare the sentence with the phrases or readings of the resolved variables. If a phrase contains a delimiter such as a comma, use the whole candidate reading. An ambiguous split or a conflicting bound needs review.
4. Resolve dependencies, including forward references. Check that the enclosing context supplies the free arguments of each definition unambiguously. Reject missing definitions and unsupported cycles. Never select the nearest sibling to break a tie.
5. Instantiate the [composition rule](02-composition.md#tree-rule) for each node. A reverse reading should recover the scope, domain and obligation even when two authors use different words.

The draft assumes a closed set of declarations. The table below gives the example definitions in prose. A mechanical reader would need their typed counterparts and an agreed way to recognise their wording. An arbitrary English paraphrase cannot be verified from the IDs alone.

</resolution>
<reference-and-witness id="reference-and-witness">

### A reference can carry a definition or require a witness

The compiler can resolve `strip` before any worker has edited anything. It obtains a relation between an argument and its trimmed spelling. To instantiate `clean` for a particular edit, it also needs that edit's argument. To check the actual decision, it needs evidence of what the form did for that edit.

| Expression | Available when resolving the document | Needed from an execution |
| --- | --- | --- |
| `draft-text` | The admissible input type | The spelling actually supplied |
| `strip` | A parameterised transformation | The actual return if checking an exported operation |
| `clean` | A family of values indexed by the edit | The identity and raw spelling of the relevant edit |
| `decide` | An obligation for every edit | Evidence tying a decision to that edit |

This distinction also applies to requirements defining events. Referencing a requirement that demands a request gives us a description of the request to seek. It cannot establish that a request occurred. Otherwise the assumptions of the consumer would supply the producer's missing evidence.

</reference-and-witness>
<variable-definition id="variable-definition">

### What a definition must expose for test derivation

The [submission experiment](experiment/README.md#derive) suggests a stricter interpretation of a variable. A name and a type may suffice to check that a sentence is well formed. To derive an experiment we also need to recover the construction behind the type. Here is a candidate record for the action in [the payload requirement](experiment/requirements.md#payload).

| Part of the definition | `send-clean` |
| --- | --- |
| Parameters and their sources | Attempt $a$ from the enclosing dispatch, revision $e$ captured for $a$, reception $r$ from the child event |
| Domain | All receptions attributed to $a$, including missing or ill-formed bodies |
| Law | Decoding succeeds and the received text equals `clean(e)` |
| Observable distinction | The receiver supplies the actual field. The submitted edit supplies the independent expected value. |

This information can live in the typed definition reached through an ID. No new tag fields are needed. The first three rows describe meaning. The last row identifies the evidence needed to test it. A generator can separately seek a distinguishing input, such as a spelling that changes under trimming.

One further rule concerns history. If the meaning of an action depends on the state it changes, specify the evaluation point. In the [activation example](experiment/variables.md#dependencies), permission reads the prefix before the press. The interval that prevents a second press begins at the permitted press itself.

</variable-definition>
</bindings>
<modifier-scope id="modifier-scope">

## How a modifier supplies a domain

Let $h$ be an actual history in a supported environment. Let $M_m(h,\Gamma)$ contain the matches contributed by modifier $m$. A match carries bindings and the region in which the obligation applies. Each match creates one instance of the requirement.

| Form | Matches | Scope supplied to descendants |
| --- | --- | --- |
| Basic | Each applicable subject and input already admitted by the enclosing context | The same bindings and region |
| When $E$ | Each occurrence $e$ of $E$ in that region | The occurrence, its arguments and its declared continuation |
| While $S$ | Each maximal interval in the region on which $S$ holds for the bound subject | That interval and subject |
| If $P$ | Each declared decision for which $P$ holds | The decision, its inputs and the evidence for $P$ |
| Where $F$ | Each supported configuration satisfying $F$ | That configuration and its declared capabilities |

For Basic, the root of a pure operation can supply all admissible inputs. An enclosing edit can supply a particular input. For While, a state invariant applies throughout the interval. A child event is sought once per occurrence in that interval. Re-evaluating the entire child history at every observation point would count the same occurrence repeatedly.

A When clause needs a way to establish when its consequence is due. The action may require an immediate return, a later event, a deadline or a continuing invariant. If a child relies on the lifetime of a request, the enclosing definitions must supply its identity and lifetime. A missing end condition leaves questions about later events open.

If and Where quantify over different contexts. A tool that lacks an observer cannot classify the corresponding product feature as absent. Equally, observing a false condition establishes no obligation to perform the opposite action. Write that obligation separately if required.

<child-activation id="child-activation">

### Which scope activates the child?

Consider requirement 2 and its child.

> While a submission is awaiting a reply, the submission form shall indicate that this submission is pending.
>
> When the worker attempts to activate Submit again, the submission form shall issue no additional request in response to that attempt.

The parent binds an interval $I$ and a submission $s$ on form $f$. The child matches attempts on $f$ whose occurrence lies in $I$. The parent must indicate pending even in a history with no second attempt. The child still applies if the implementation fails to display the pending cue. The outstanding request establishes the state independently of that cue.

If a second attempt occurs just before the end of $I$, a request caused by it could appear just after $I$. Membership in $I$ selects the trigger. The action's observation window determines how long to watch for its consequence.

Now suppose operations $C$ and $I'$ can both produce an event $D$. Compare two restrictions on occurrences $d$.

$$
\begin{equation}
t(d)\in\operatorname{lifetime}(c)
\qquad
\operatorname{producedBy}(d,c).
\end{equation}
$$

A While scope can impose the first restriction. For the second, the event must carry a justified link to the particular occurrence $c$. An event from $I'$ could occur during $c$'s lifetime, and a reply attributable to $c$ could arrive after it ends. These two histories tell us whether a temporal scope is sufficient.

</child-activation>
</modifier-scope>
<vocabulary id="vocabulary">

## What the example vocabulary means

These are the definitions referenced by [`submission.md`](submission.md). The table makes the proposed type information explicit for review. A requirement that supplies a type has one name in the same vocabulary. For instance, `draft-text` names requirement 5 and provides the input type of `edit`. There is no additional declaration of that type in the opening tag of requirement 1.

| Variable ID | Typed interpretation in the example |
| --- | --- |
| `draft-value` | The value whose admissible shape is defined by [requirement 5](submission.md#draft-text). |
| `alphabet` | All finite sequences of Unicode scalar values, including the empty sequence. No normalisation is implied. |
| `edit` | An edit $e$ carrying the form identity and a new spelling `raw(e) : draft-text`. |
| `form` | The submission form identified by the bound edit, outstanding submission or outcome. |
| `decision` | Establish an eligibility decision for this edit. Its children determine the correct value. A pending restriction can still prevent activation. |
| `strip` | For the supplied text, remove the maximal prefix and suffix of U+0020 and preserve the rest exactly. Applied to `raw(e)` this defines the family exported by [`clean`](submission.md#clean). |
| `gate` | For this edit $e$, require eligibility exactly when the scalar count of the value of `clean(e)` is between $1$ and $5$ inclusive. |
| `waiting` | Identify the submission, outstanding attempt, form and interval awaiting its reply. |
| `show-pending` | Require a pending indication for the bound submission throughout that interval. |
| `repeat-attempt` | An attempt to activate Submit again on the bound form. Include attempts on disabled controls. |
| `no-extra` | Exclude additional requests attributable to that attempted activation. |
| `failure` | At a retryable outcome, bind the submitted spelling and form if no edit has intervened since submission. |
| `retain` | Require that the editor contain that original spelling at the recovery observation point. |
| `export` | Select configurations offering a standalone sanitiser. |
| `sanitiser` | Bind an invocation of that operation with argument of type `draft-text` and its actual return. |

The reference path `classify → gate → clean → strip` crosses a sibling boundary. The path `decide → edit → draft-text → alphabet` reaches a different branch. In [requirement 4](submission.md#standalone), `strip` is applied to the sanitiser's argument. Reusing the transformation imports no particular worker's edit.

The example leaves the catalogue of retryable errors and the physical deadline for a rendered cue open. The [case table](04-test-case-matrix.md) distinguishes these decisions from facts that already follow from the definitions.

</vocabulary>
</requirement-grammar>
