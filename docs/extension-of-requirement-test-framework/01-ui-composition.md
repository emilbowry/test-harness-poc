# 1. Composing user interfaces

[Overview](README.md) · [Next — Composing requirements](02-requirement-composition.md)

Suppose we support a finite family of UI frameworks, initially React, SwiftUI and Jetpack Compose. We want to say once what a choice, a disclosure or a modal means, then build larger requirements out of them. How much of a whole screen can we verify from those parts?

The starting point is an independent F* specification `S<P>`, parameterised by the platform. It can generate conformance tests for separately authored native components. A compatibility layer maps the common vocabulary to each platform and makes permitted exceptions explicit. The same description could eventually supply a native renderer. Generating the implementation would introduce a further question about which parts of the renderer and generator we can trust.

## What the earlier libraries suggest

The [logging tool's button](../../../../side-projects/logging-tool/development/core/dev/app/src/ui-library/button/button.tsx) connects a disabled value to behaviour, accessibility and appearance. Its [surface](../../../../side-projects/logging-tool/development/core/dev/app/src/ui-library/surface/surface.tsx) accepts arbitrary children. This suggests a distinction between a primitive with its own interaction contract and a container expected to preserve the contracts of its children.

The MK5A library goes further. It separates the introduction of a piece of state from the components that read or change it.

| Composition | State and operations | Requirement suggested by the composition |
| --- | --- | --- |
| [Segmented control](../../../../../visaris-worktrees/mk5a-competency/src/components/segmented-control/segmented-control.tsx#L38) | `WithSegments` owns the selection. The row offers choices. Each panel reads the selection. | Selecting a key changes the indicated choice and reveals the corresponding panel in the same scope. |
| [Searchable list](../../../../../visaris-worktrees/mk5a-competency/src/components/searchable-list/searchable-list.tsx#L35) | A field writes the query that the list body reads. | Editing one query changes the matching rows in its list and leaves a neighbouring list alone. |
| [About dialog](../../../../../visaris-worktrees/mk5a-competency/src/pages/home/home.tsx#L165) | Disclosure owns the open flag. The overlay handles dismissal and scrolling. The dialog handles focus. | While open, interaction belongs to the dialog. Dismissal releases the restrictions associated with this instance. |
| [Submission wizard](../../../../../visaris-worktrees/mk5a-competency/src/pages/submit/submit.tsx#L124) | The first selection determines the domain and lifetime of the second. The wizard owns the position. | A task chosen for one subsystem cannot silently become a task in another when the first choice changes. |

These are candidate laws inferred from the patterns. The historical implementations illustrate why one would want the laws. The MK5A links refer to the neighbouring `visaris-worktrees` checkout.

A shared component name is weak evidence of equivalence. For instance, the Visaris [React segmented control](../../../../visaris/development/core/testing/libraries/ui/ui-react/src/components/SegmentedControl.tsx#L41) forwards a click on the current option. The [Swift selection binding](../../../../visaris/development/core/testing/libraries/ui/ui-swift/Sources/VisarisUI/Components/SegmentedControl.swift#L168) suppresses repeated selection and distinguishes guarded attempts. A common contract has to decide whether an attempted selection, a changed selection or both are observable. Only then can we decide which differences matter.

## What it means for two interfaces to be the same

Fix the platform, input mode and supported presentation context. Let $S$ contain reachable application states, including relevant history. Let $V$ describe what a user can perceive in that mode. Let $U$ contain immediate interactions, with enough information to distinguish two controls with the same label.

$$
v:S\to V
\qquad
a:S\to\mathcal P(U)
$$

The equal-availability requirement is

$$
v(s_1)=v(s_2)\quad\Longrightarrow\quad a(s_1)=a(s_2).
$$

It says exactly when we can forget the hidden state for this particular question. On the reachable views there exists a function $A$ such that $a=A\circ v$ if and only if the implication holds.

**Argument.** Given a reachable view, take the actions of any state presenting it. The implication makes the result independent of the representative. Conversely, applying a function $A$ to equal views gives equal sets of actions.

This resolves the question of whether the principle is an axiom. It is a design requirement when presentation and availability are specified independently. It holds by construction inside a model that indexes its permitted choices by the view. For an independently implemented target, it remains an obligation.

The corresponding deterministic one-step model can be written as

```text
present : State → View
Action  : View → Type
step    : (s : State) → Action (present s) → State
```

For a given view $v$, let $C(v)$ contain the possible underlying states presenting that view. A choice takes a pair $(v,c)$ with $c\in C(v)$ to some $(v',c')$. The set of available choices depends only on $v$. The continuation can use $c$. Effects and later environmental events enter in [chapter 3](03-interaction-graphs.md).

### A disabled button that still looks enabled

The contrapositive of equal availability says that a difference in available actions requires a perceptible difference. Many distinct internal states can still have the same appearance. Conversely, two statuses may look different yet offer precisely the same actions.

Define presentation independently of the action inventory being checked. For a visual claim, an invisible change to an internal `enabled` bit supplies no cue. For a screen reader, the announced disabled state may supply one. State the cues required for each mode. A tiny pixel difference alone says little about whether a user can distinguish the two.

There are several distinct ways for an interface to be wrong.

| Observation | Obligation |
| --- | --- |
| A required action is absent, or an extra action is offered | Completeness or soundness against the independent specification |
| Two indistinguishable presentations accept different immediate interactions | Independence from hidden context |
| A control accepts input but activates the wrong row, sends a wrong value or dispatches twice | Correct binding, arguments and multiplicity |
| A correctly initiated request fails at the service | The outcome and recovery laws for that request |

Equal availability alone would also hold for a system that never offers any actions. The other obligations give the property its practical force.

### Folded Options

Take only the Settings switches during an idle session. Compare two legal histories.

| History | Current presentation | Immediate choice | Result of switching Options on |
| --- | --- | --- | --- |
| Start fresh | Options off | Turn Options on | Online is on |
| Turn Options on, turn Online off, turn Options off | Options off | Turn Options on | Online is off |

The hidden preference survives. The three other subordinate choices reset when Options is switched off. The [Settings law](../../../../visaris/visaris-testing/mobile-spec/requirements/requirement-1/requirement-1.1/LAW.fst#L163) states this preservation property. The [native pane](../../../../visaris/development/core/testing/mobile/ios/VisarisInspect/Application/Sources/VisarisInspectApplication/Settings/SettingsPane.swift#L123) illustrates the separate question of when those choices appear.

With four subordinate Boolean switches, the idle example in [Part 2](../testing-thesis-pt2.md#L137) has 18 reachable decision states, 17 visible switch configurations and two sets of control names. Counting a toggle by its control gives six pairs of shape and action, yet there are $2\times1+16\times5=82$ directed transitions.

The distinction persists when sign-out is included. Grouping the [generated Settings cases](../../../../visaris/visaris-testing/mobile-spec/generated/worker/plan.json) by the operation names offered at each prior state gives the following counts. They cover only the operations in the [Settings contract](../../../../visaris/visaris-testing/mobile-spec/requirements/requirement-1/requirement-1.1/LAW.fst#L54).

| Interaction shape | Decision states | Choices per state | Transitions |
| --- | ---: | ---: | ---: |
| Idle, folded | 2 | Options and Sign Out · 2 | 4 |
| Idle, expanded | 16 | Five switches and Sign Out · 6 | 96 |
| Confirmation open | 18 | Confirm and Cancel · 2 | 36 |
| Signing out, folded | 2 | Options · 1 | 2 |
| Signing out, expanded | 16 | Five switches · 5 | 80 |
| **Total** | **54** | **5 distinct sets of control names** | **218** |

Including the target Boolean in each change yields 35 distinct sets of action payloads. Each expanded group has 16, each folded group has one, and confirmation has one. The [generator](../../../../visaris/visaris-testing/mobile-spec/requirements/requirement-1/requirement-1.1/TEST.fst#L119) adds initialisation for 219 cases. Its term `view` carries the decision state, including the hidden preference. These are counts in a decision model. The [Swift binding](../../../../visaris/visaris-testing/mobile-spec/requirements/requirement-1/Bindings.swift#L80) replays actions directly.

**Reuse the description of the controls. Keep both histories for the retention requirement.** Reusing all subsequent exploration would need a stronger argument about future observations.

## Building the interface inductively

A small language of descriptions could support independent interpretations for presentation, immediate choices, layout constraints and generated checks. For instance, the switches alone could be described by the following expression.

```text
Advanced(s) =
  Group(
    Toggle(Options, s.options),
    When(s.options,
      Group(Toggle(Project,   s.project),
            Toggle(Completed, s.completed),
            Toggle(Costs,     s.costs),
            Toggle(Online,    s.online))))
```

When `s.options` is false, changing `s.online` cannot affect the projected switches. This follows from the law for `When`. The requirement that turning Options off preserves `s.online` needs a separate law about the state transition. In particular, `When` tells us nothing about how a preference is stored.

A constructor contributes both a rule for deriving choices and a condition under which a renderer can realise that rule.

| Constructor | Law for immediate interaction | Condition that makes it valid |
| --- | --- | --- |
| `Group(x, y)` | Take the disjoint union of the children's choices. | Preserve the source of each action and prevent unintended interference. |
| `When(g, x)` | Offer the choices of `x` only while `g` holds. | Hidden children cannot still intercept input. Specify separately whether their state survives. |
| `ForEach(keys, child)` | Offer a choice with its owning key. | Keys are unique within the scope and continue to identify the same entity across updates. |
| `Disclosure(open, trigger, child)` | Keep the trigger available and expose the child when `open` holds. | The trigger updates the same instance whose supplied flag controls the content. |
| `Modal(base, dialog)` | Restrict interaction to the dialog and its permitted dismissal actions. | Pointer, keyboard and accessibility routes honour the barrier in the supported modes. |
| `Layout(rule, x)` | Preserve the intended choices of `x` under the stated spatial conditions. | Bounds, occlusion, focus and gesture routing allow the advertised interactions. |

### Who owns a hidden child's state?

Consider a list whose rows each disclose their own details. Supply the open flag explicitly, just as `Advanced` takes the Options flag from the state.

```text
Rows(s) =
  When(s.visible,
    ForEach(s.order, k ↦
      Disclosure(s.open[k], ToggleRow(k), Details(k))))
```

The list owns a map indexed by row identity. `ToggleRow(k)` changes only `open[k]`. In this example hiding the list and reordering it both preserve the map. Removing a row destroys its entry. Inserting a new row initialises it closed, even if the display position or label is reused. If filtering should preserve disclosure, filter the visible order while retaining the underlying identities.

Open A, hide the list, reorder B before A, then reveal the list. A should still be open and B closed. Delete A and create a fresh row with the same label. Its details should be closed. These two histories distinguish preservation by identity from preservation by position and from accidental reuse after destruction.

Production state can still be local to each row. The binding must realise the specified lifetime across removal, remounting and reuse. The rules for `When` and `ForEach` can then describe presentation without importing a particular framework's reconciliation rules. The [wizard](../../../../../visaris-worktrees/mk5a-competency/src/components/wizard/wizard.tsx#L151) has the same issue when a worker returns to a previous step.

## Geometry as a premise of composition

Suppose two independent controls in a horizontal row require minimum interaction widths $w_1,w_2$, gap $g$ and usable width $W$. The layout can promise both controls side by side under the premise

$$
w_1+g+w_2\le W.
$$

A placement rule can then guarantee containment and disjoint target interiors. Turning that geometric result into an interaction guarantee requires additional premises about which layer receives input, clipping and gesture ownership. A transparent overlay can intercept both controls while every rectangle still satisfies the inequalities. A parent style can also erase a disabled cue that was clear on the isolated button.

Pass the relevant context explicitly wherever possible. A child can declare a size requirement and a parent can discharge it or choose a specified alternative. For example, a regular toolbar may offer **Export** directly while a compact one places it inside an overflow menu.

| View | Procedure | Obligation |
| --- | --- | --- |
| Regular | Export | Export the selected records once. |
| Compact | Open menu → Export | Expose Export, preserve its inputs and export the same records once. |

**Open menu** is a one-step prefix of a [procedure](03-interaction-graphs.md#from-one-call-to-a-procedure). Its [frame condition](02-requirement-composition.md#state-footprints-and-frame-conditions) permits changes to presentation and focus while preserving the selection, pending edits and outstanding work. It must leave Export enabled when promised and produce no export itself. Under the same external conditions, both paths can then satisfy the same domain requirement despite their different immediate choices. A menu that clears the selection violates the composition even if the Export button works perfectly in isolation.

For algorithmic layouts, verify the placement function over its stated domain. For ordinary compositions, relational requirements such as containment, reading order and non-overlap may suffice. Font metrics, wrapping, viewport changes and actual hit regions require a faithful model or measurements at the appropriate boundary.

## What static reasoning can replace

For a supplied state, the specification can generate an expected instantaneous hierarchy. Compare it with a separately obtained observation of the screen in the same context. A useful comparison identifies each control by its role and owning key, checks values and enabled cues, and checks ordering where order matters. An observation of the visible portion of a list leaves its unobserved rows open. A row reachable after scrolling represents a different claim from a row immediately available to tap.

If production views are terms in a closed description language, we can derive the predicted tree, action bindings and layout obligations from the term. For each platform, establish how its interpretation preserves the specified observations. A separately written native screen adds a correspondence obligation between that screen and the description. A shared generator also needs an independent check against the intended laws, since the same mistake can enter both a generated view and its expected tree.

Rendered hierarchies are useful observations with different meanings. SwiftUI can [combine accessibility children](https://developer.apple.com/documentation/swiftui/accessibilitychildbehavior/combine), and Compose exposes [merged and unmerged semantics](https://developer.android.com/develop/ui/compose/accessibility/semantics). Use a declared platform projection to compare the relevant features. Preserve unexpected interactive elements for investigation. A native control and a library wrapper can expose the same observations, so provenance requires separate source evidence.

On Apple platforms, [Swift Testing can drive XCUIAutomation](https://developer.apple.com/documentation/updates/xcuiautomation). A small host app can present one component in a supplied state. A [snapshot](https://developer.apple.com/documentation/xcuiautomation/xcuielementsnapshot) exposes attributes and descendants. [Hittability](https://developer.apple.com/documentation/xcuiautomation/xcuielement/ishittable) is a separate live query. Observing the resulting dispatch takes a further step. On the web, [jsdom omits layout](https://github.com/jsdom/jsdom#unimplemented-parts-of-the-web-platform), so a DOM check alone cannot establish geometry.

This gives four independently useful stages.

1. Specify atomic behaviour and generate checks for each platform.
2. Compose descriptions and check hierarchy, state binding and interaction laws.
3. Derive geometric obligations and measure the assumptions that depend on a renderer.
4. Optionally chain semantic actions into walkthroughs where reachability or history matters.

The first three stages stand on their own. The question behind all three is what a composition may legitimately inherit. [Chapter 2](02-requirement-composition.md) states that question without reference to a UI.
