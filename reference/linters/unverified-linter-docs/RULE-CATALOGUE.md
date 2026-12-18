<rule-catalogue>

# Current TypeScript linter rule catalogue

This catalogue describes the checked-out implementation inspected on `2026-10-23`. It distinguishes what a predicate rejects from the stronger interpretation suggested by its diagnostic. It covers all `37` rule directories, the CLI's file-layout rule, and the ESLint layer. These emit `26` distinct native diagnostic codes. A code names a grammar concern, not one independently implemented rule: `T8`, for example, is shared by several families.

The active registry is [pipeline.ts](../src/engine/pipeline/pipeline.ts), which imports and calls the families directly. [rules.ts](../src/lints/rules/rules.ts) is only a re-export of `noLocalBoundaryImportsLint`; it is not an exhaustive registry. The examples and explanations below describe individual predicates, not fixtures certified to pass the whole linter. A locally permitted form can still be rejected by another family, TypeScript checking, or ESLint.

<scope id="catalogue-scope">

## Reading scope and guarantees

Most checker-backed facts are collected from the native project's source files after excluding default and external libraries, using [ownFileName](../src/lints/rules/dedupe/dedupe.ts), then filtered by the current file. Individual rules occasionally narrow comparisons further to the same file. This is the compiler's project universe; it is not every source file anywhere in the repository or every runtime client of an exported API.

All AST findings subsequently pass through [CLI suppression](../src/engine/cli/cli.ts), lines `343–388`. A finding is removed when its node is a sanctioned effect node; `P4` additionally has a nested-call exemption. These predicates are defined in [effect-backdoor.ts](../src/lints/exceptions/effect-backdoor/effect-backdoor.ts). They recognize particular action/type shapes, including base and lifted forms and a promise-bearing wire head; they do not grant an entire function body unrestricted immunity. The separate line findings for indentation and comments are not filtered this way.

The ESLint layer runs separately. Its explicit-return-type messages are removed when the same file and source line contains a sanctioned node. Its array-type messages suggesting `ReadonlyArray<` are unconditionally removed. Other ESLint findings remain. Consequently, neither a native rule read in isolation nor a count of unsuppressed native findings defines the accepted language.

The catalogue uses three distinctions throughout:

- **Syntactic invariant:** an exact AST or text pattern is absent, subject to filtering.
- **Checker-relative invariant:** the pinned checker reports a relation, type flag, symbol, or reference count. This is evidence about TypeScript's model, not a proof about arbitrary JavaScript executions.
- **Heuristic:** a finite syntactic/checker observation approximates a stronger property such as necessity, termination, semantic equality, or external provenance.

The linter does not, by itself, run a complete typecheck or establish that every program admitted by TypeScript and these rules terminates, is pure, has a unique implementation, or satisfies an external requirement. These are separate proof obligations.

</scope>
<type-structure id="catalogue-type-structure">

## Type structure and canonical presentation

<valid-union id="catalogue-valid-union">

### `valid-union` — `T5`, `F-T`

[Source](../src/lints/rules/valid-union/valid-union.ts). The syntax pass rejects a union AST with fewer than two children, direct `undefined` or `void` constituents, and sibling constituents whose `getText()` strings are equal. The checker-backed `subsumedLint` additionally rejects a literal constituent when it is assignable to a sibling bare type reference. Here “bare” means a `TypeReference` with one AST child, normally its name; applied generic references are not considered by that subsumption arm.

The intention is a distinct, explicit sum with one authored absence representation. The actual guarantee is narrower than semantic pairwise disjointness or irredundancy: general overlapping aliases, arbitrary subsumed constituents, and differently spelled equivalent constituents are not all compared here. The duplicate test is textual; the subsumption test concerns literal-to-reference assignability only.

</valid-union>
<valid-mapped-pi id="catalogue-valid-mapped-pi">

### `valid-mapped-pi` — `T7`, `F-T`

[Source](../src/lints/rules/valid-mapped-pi/valid-mapped-pi.ts). For every mapped type, `T7` rejects a key constraint that is not syntactically a `TypeReference`, the `-?` modifier, and a missing value child. `F-T` rejects a value that contains no key reference, and an explicit remap with no key reference. To find dependence, it matches subtree nodes against the binder's text, then asks whether any matching node resolves with the checker `TypeParameter` flag.

This promotes named domains and a visible family indexed by the key. It does not independently prove that the named domain is finite, that the value family varies extensionally with the key, that remapping is injective, or that no remapped keys disappear. A named generic domain can be wide. A syntactic occurrence can be semantically redundant. Remapping can merge keys. The nonconstant-value restriction is an additional design choice: mathematically, a constant family is still a legitimate dependent product, as the ordinary-product special case.

</valid-mapped-pi>
<type-anf id="catalogue-type-anf">

### `type-anf` — `F-T`

[Source](../src/lints/rules/type-anf/type-anf.ts). The composite classifier includes unions, intersections, tuples, mapped types, conditional types, function and constructor types, interpolated template types, and references/arrays containing composites. It rejects composite children in union/intersection/tuple/template containers, type applications, arrays, conditional check positions, conditional pattern positions, literal-member annotations, mapped remaps, and mapped values other than a conditional. It rejects nonfunction composite function/constructor codomains while allowing a directly returned function stage.

An explicit exception excludes nodes on a conditional's true/false branch path from this extraction policy. Branch construction is governed separately by `constructive-elimination`. The aim is named reusable intermediate types and small local expressions. This is a syntactic normalization discipline, not a confluent reduction system or a proof that a type has only one spelling.

</type-anf>
<constructive-elimination id="catalogue-constructive-elimination">

### `constructive-elimination` — `T9`, `T10`

[Source](../src/lints/rules/constructive-elimination/constructive-elimination.ts). `T9` examines the `extends` pattern of each conditional type. A pattern is locally sanctioned if it contains `infer`, textually matches the last child of some type parameter in the enclosing alias, or participates in a recognized swapped pair of conditionals whose check and pattern texts reverse one another. Otherwise it reports either a foreign named split or an unsanctioned structural split.

`T10` walks branch content until crossing another conditional boundary. It rejects ambient keyword types other than `never` and operator keywords, `this` types, literal types, constant templates, type/import queries, and foreign type references. Branch references are locally permitted when their head is the enclosing alias name, a parameter name found in that alias, `Array`, or `ReadonlyArray`. The global vocabulary rule can still reject `ReadonlyArray`.

These predicates favor output constructed from the checked input. Matching a constraint or a swapped query is based on syntax and text, not an elaborated derivation in constructive logic. In particular, the diagnostic phrase “assumes LEM” is a design interpretation; the rule does not establish a formal correspondence between TypeScript conditional evaluation and excluded middle.

</constructive-elimination>
<parametric-flow id="catalogue-parametric-flow">

### `parametric-flow` — `T8`

[Source](../src/lints/rules/parametric-flow/parametric-flow.ts). This pass considers aliases whose immediate right-hand side is a function type. It follows the first checker call signature through returned call signatures to a terminal return type. A terminal type with the `Number` or `Boolean` flag is a locally exempt “floor”; other terminal types are governed. A governed alias with no type-parameter AST anywhere in its subtree is rejected as unquantified.

For a governed alias containing a type parameter, a second arm rejects a bare `string` or `number` keyword occurring both beneath any parameter and directly in a function-type codomain. It aims to prevent a wide channel from bypassing the declared correlation. Aliases that hide the width, deeper covariant positions, and the complete polarity of higher-order parameters are not analyzed as a variance calculus. `number` and `boolean` are operational exemptions in this implementation; calling both an “infinite floor” in diagnostics does not make boolean mathematically infinite.

</parametric-flow>
<relevant-type-params id="catalogue-relevant-type-params">

### `relevant-type-params` — `T8`

[Source](../src/lints/rules/relevant-type-params/relevant-type-params.ts). For direct function aliases, this pass inspects parameters declared on an alias or function type. It counts matching type-reference heads in the parameter's parent subtree. A domain occurrence is beneath any parameter AST; a codomain occurrence is under a function type but beneath no parameter AST. Counts are based on names, not a complete symbol-resolved polarity analysis.

It reports a parameter occurring in neither side; an inner function parameter occurring only in the codomain; or an inner parameter appearing exactly once in a domain and never in a codomain. When parameters exist and none of those issues occurs, but no parameter spans both sides, it emits one of two further findings depending on whether a terminal syntactic codomain resolves to the number/boolean floor. The intended invariant is relevant, inferable correlation. Actual occurrence is necessary evidence for many such correlations, but does not prove parametricity, inferability at every caller, semantic relevance, or uniqueness of inhabitants.

</relevant-type-params>
<valid-fn-type id="catalogue-valid-fn-type">

### `valid-fn-type` — `T8`, `F-T`

[Source](../src/lints/rules/valid-fn-type/valid-fn-type.ts). The syntax pass treats both function and constructor type ASTs as stages. It rejects zero parameters, multiple parameters, non-rest parameters, a bare unannotated rest, an inline tuple domain, a rest domain that is neither a tuple nor reference, and the explicit heads `Array`/`ReadonlyArray` as a domain. The zero-parameter finding is skipped in `.interfaces.ts`; direct `void` codomains are also skipped there. Direct `undefined` codomains are rejected everywhere by this family.

The checker pass rejects a named rest domain resolving to `any`, any codomain resolving to `any`, a nonparameter domain that is not a tuple, a parameter domain whose known bound is neither tuple nor array, and an array-bound parameter whose first type argument is `any`. These are precise type-shape checks; a generic array-bound rest is intentionally distinguished from a directly named unbounded array domain.

A final narrowing screen applies only when the return is a literal or union entirely of literals and the rest parameters resolve to tuples whose elements are all literals or literal unions. It compares the return's constituent count with the product of tuple-element counts, rejecting a larger codomain. The useful mathematical fact is that a function's image cannot have greater cardinality than its finite domain. An annotated codomain need not equal its image, so this is a minimality policy, not a typing-validity theorem. Passing the screen establishes neither surjectivity nor injectivity nor a unique function. Correlations between tuple slots, generic relations, runtime behavior, and alias identity need separate treatment.

</valid-fn-type>
</type-structure>
<term-grammar id="catalogue-term-grammar">

## Terms, flow and local readability

<binding-form id="catalogue-binding-form">

### `binding-form` — `E1`

[Source](../src/lints/rules/binding-form/binding-form.ts). Variable declarations in declaration lists must be `const`. Plain identifier bindings require explicit annotations. Direct string/number keyword annotations with literal initializers receive a widening finding; other bare keyword annotations receive a keyword finding. Other than those keywords, the admitted annotation AST shapes are a type reference or literal type, so inline composites are rejected.

Two checker arms target variable-initializer arrows containing any object or array literal. A direct function-type annotation with `any`/`unknown` or `object` as the return is reported as losing structure. An annotation resolving to zero call signatures is reported as having no return position. These arms inspect particular annotations and constructing arrows; they do not prove that every produced field or value is represented exactly in every codomain. `const` prohibits rebinding, not mutation through references.

</binding-form>
<defined-literals id="catalogue-defined-literals">

### `defined-literals` — `E1`

[Source](../src/lints/rules/defined-literals/defined-literals.ts). A literal is checked only when a chain of permitted ancestors reaches an annotated variable declaration. The transparent ancestors are array/object literals, property assignments, conditionals, arrows, return statements, blocks and parentheses. String, numeric and boolean literals are reported when their contextual type is respectively a wide string, number or boolean. The string test also recognizes a contextual union containing wide string and no string-literal member.

Template expressions, no-substitution templates and `+` expressions with a direct string-literal child are reported when their contextual type is wide string on the same transparent path. Calls interrupt this path. The intention is to carry authored literal information in the specification. The guarantee is contextual and positional; it is neither complete constant propagation nor a proof that every runtime string is the exact image of its type-level family.

</defined-literals>
<staged-arrow id="catalogue-staged-arrow">

### `staged-arrow` — `E3`

[Source](../src/lints/rules/staged-arrow/staged-arrow.ts). Every arrow is checked for an empty parameter list, multiple parameters, a non-rest parameter, destructuring in rest position, rest re-annotation in a syntactically contextual position, or an unannotated rest outside one. “Contextual” here means an annotated variable initializer, a property assignment, an arrow body, or a return statement; the predicate does not independently ask the checker whether a contextual type exists.

Any call whose callee child is itself a call is rejected as same-site staged application. The checker-backed gratuitous-stage arm targets a variable-initializer arrow whose body ends directly in another arrow. When rest parameters have references and every resolved reference to the binding immediately saturates all counted stages, it reports that the inner arrow never escapes. This discourages redundant currying and inline implementation choices. Reference observations do not prove a temporal property of all future callers, and the local nested-call shape is broader than a semantic proof that every stage has been supplied.

</staged-arrow>
<term-anf id="catalogue-term-anf">

### `term-anf` — `P4`, `E4`, `E7`

[Source](../src/lints/rules/term-anf/term-anf.ts). `P4` rejects a call/new expression directly in another call/new argument position; a nonlogical binary expression in argument position; a conditional or logical binary (`&&`, `||`, `??`) in argument position; and a nonlogical binary nested in another nonlogical binary, ignoring intervening parentheses for this last test. This approximates administrative normal form by asking for named intermediate operands. The effect exception supplies the additional CLI filtering already described.

`E4` reports a return that is not the final direct child of its nearest function-body block, a function-body block without an owned return, and an arrow block consisting only of a return-with-expression. Function-expression blocks are exempt from the missing-conclusion arm, although the separate vocabulary rule rejects function expressions.

`E7` recognizes a root `??` expression returned by an arrow or return statement when both operands are calls/new expressions, every left argument's text occurs among right arguments, the left argument list is nonempty, and some left argument text ends in `]`. It discourages displaced branching encoded as repeated same-operand application. This is deliberately described as a text/shape heuristic, not equivalence analysis.

</term-anf>
<dispatch-record id="catalogue-dispatch-record">

### `dispatch-record` — `E5`

[Source](../src/lints/rules/dispatch-record/dispatch-record.ts). For a variable declaration containing an object literal or `satisfies` expression, this rule inspects a direct `Record` annotation's first type argument or a direct mapped annotation's key constraint. If the key node is not a `TypeReference`, it rejects the anonymous domain. A reference is not checked here to be a literal union or finite. The style layer separately bans `Record`, and binding-form rejects an inline mapped annotation. Thus this is an additional local guard, not a complete checker for dispatch-table totality.

</dispatch-record>
<no-banned-terms id="catalogue-no-banned-terms">

### `no-banned-terms` — `F-E`, `F-T`, `E0`

[Source](../src/lints/rules/no-banned-terms/no-banned-terms.ts). The forbidden term forms are function declarations/expressions; an arrow under another function unless it is directly an arrow body or return child; a function expression/arrow in a recognized parenthesized call position; `switch`; `throw`; `try`; `async`; `await` under an arrow/function declaration/function expression; type assertions including `as const`; and optional property, element or call chains. Top-level `await` is locally permitted.

Name-based exclusions reject `new Map`, `new Set`, `globalThis.Map`/`.Set`, property access named `bind`, and type-reference heads named `Map`, `Set`, `Readonly`, `ReadonlyArray`, or `ReadonlyMap`. A readonly type operator is rejected. These predicates are not a full symbol-based ban on every equivalent builtin access route.

`Promise` references are rejected unless their immediate parent is a function type, the intended wire-head codomain position. `E0` rejects inline exported variable statements/functions and export-assignment ASTs outside `.types.ts`. The intention is one named arrow vocabulary, explicit suspension, and grouped exports. The implementation does not establish that there is exactly one export group, a complete effect system, or absence of mutation: there is no general assignment/mutating-method analysis in this family.

</no-banned-terms>
<no-dead-components id="catalogue-no-dead-components">

### `no-dead-components` — `T8`

[Source](../src/lints/rules/no-dead-components/no-dead-components.ts). For the identifier of an arrow's rest parameter when the checker resolves that parameter to a tuple, the pass finds symbol references. It counts distinct element-access index texts. If no reference reads the tuple in a non-element-access form and the number of distinct index texts is smaller than the tuple's type-argument count, it reports a dead domain component. Any whole-tuple/nonindex use stops that finding. This is a useful conservative usage heuristic, not a proof that every domain component influences the result or is read on every path.

</no-dead-components>
</term-grammar>
<global-analysis id="catalogue-global-analysis">

## Reuse, equivalence and totality approximations

<dedupe id="catalogue-dedupe">

### `dedupe` — `G1:A`, `G1:B`, `G1`

[Source](../src/lints/rules/dedupe/dedupe.ts). `G1:A` compares every nonopaque alias in the current file against project aliases and interfaces at other source sites with the same generic/non-generic status. A match is equal canonical text or checker mutual assignability. Canonical text removes the declaration name, replaces declared parameter names with positional markers using regular expressions, and removes spaces, tabs and line breaks. Types that resolve to absent/`any`/`unknown` are excluded on the alias side; opaque peer types cannot satisfy the mutual-assignability arm.

`G1:B` compares interfaces with top-level `.interfaces.ts` candidates using canonical text after bounded repeated textual substitution of other local interfaces. `G1` compares nongeneric template aliases with generic template aliases in the same file, using equal hole count and hole ordinal/text together with a matching head prefix and tail suffix. This is a template-family recognition heuristic, not general type-level evaluation.

The useful global constraint is shared naming of recognized type shapes. Textual normalization is not binding-aware alpha-equivalence: it does not distinguish occurrences inside literal text from identifiers. Mutual assignability is a TypeScript compatibility relation, not identity of denotation in a sound calculus. No arm compares arbitrary term bodies, proves two implementations extensionally equal, or selects a unique surviving implementation.

</dedupe>
<unify id="catalogue-unify">

### `unify` — `G3`

[Source](../src/lints/rules/unify/unify.ts). The parallel-family arm considers aliases whose immediate body is conditional and which have a constrained/defaulted parameter. Two same-file aliases are candidates when their constraint-reference texts overlap and the number of conditional AST nodes is equal. Different raw body text then triggers “parallel families”; the implementation does not establish that only leaves differ.

The converse arms collect direct type-reference domains and codomains from function aliases. They detect same-file peers whose endpoint texts cross. A candidate must have both endpoint sets and no text shared between its own domain and codomain. An endpoint is labeled finite whenever the checker says it is a union, without requiring literal constituents. If neither side has a union endpoint, or only one does, a converse is rejected as non-enumerable. If both have some union endpoint and a compared constituent count differs, it reports incompatible sizes.

These are architectural coherence heuristics. A pair of opposite-direction arrows does not assert they are inverses, and a union of object or infinite primitive types is not a finite set of values. Even genuinely equal finite cardinalities establish only the possibility of a bijection, not that two supplied implementations form one.

</unify>
<totality id="catalogue-totality">

### `totality` — `G4`

[Source](../src/lints/rules/totality/totality.ts). An alias is considered recursive if its subtree contains a type reference whose head text matches its own name. The consumption check accepts this local shape only if some `infer` node has a rest-type parent and every self-reference has at least one type argument. Separate findings reject such a recursive alias when a conditional checks an alias-parameter head against a syntactic union, or when a template span refers to an unconstrained alias parameter.

This is a recursion-risk screen. It does not tie the recursive argument to the inferred tail, prove strict descent, identify mutual recursion, or establish a well-founded measure. It examines type aliases, not term recursion. A theorem that structural recursion over a strictly shorter finite tuple terminates would support a stronger rule; it is not the theorem checked by these predicates today.

</totality>
<refine id="catalogue-refine">

### `refine` — `G7`

[Source](../src/lints/rules/refine/refine.ts). For type parameters whose immediate bound node is `string` or `number`, it resolves references to the surrounding declaration's name and inspects the corresponding syntactic argument ordinal. It reports the parameter when at least one observed reference supplies a `LiteralType` and none supplies a bare `string`/`number` keyword. It does not infer the union of every possible argument, resolve every argument alias, or quantify future consumers.

The intention is to narrow a capability to observed use, while permitting an explicit wide witness. The precise guarantee is the existence of the two observed AST categories. The message “wider than every observed instantiation” is stronger than what is established when an observed argument is neither a literal nor a wide keyword. This remains a closed-project policy heuristic rather than a proof of an API's minimal necessary domain.

</refine>
</global-analysis>
<remaining-families id="catalogue-remaining-families">

## File strata, vocabulary, presentation and boundary families

The following families complete the native catalogue. Their predicates are just as important as the cross-project passes: they determine which authored language the more ambitious checks are able to observe.

<types-in-type-files id="catalogue-types-in-type-files">

### `types-in-type-files` — `T1`

[Source](../src/lints/rules/types-in-type-files/types-in-type-files.ts). Aliases are rejected outside `.types.ts` and `.interfaces.ts`. Within those strata, variable declarations, function declarations, expression statements and export assignments are rejected. Import-source strings in `.types.ts` are classified as external and rejected when the text after their opening quote begins with neither `.` nor `/`.

An inline-export arm selects aliases/interfaces whose immediate parent is `ExportDeclaration`; this literal AST predicate should not be silently replaced by the stronger claim that every `export type` declaration modifier is detected. A checker arm checks exact primitive literal declarations in `.consts.ts`: their first immediate type-reference annotation must resolve, directly or through an alias symbol, to an alias declared in `.types.ts`. It does not establish matching sibling filenames or exactly one grouped export. Import classification is lexical, not resolved module provenance.

</types-in-type-files>
<boundary-form id="catalogue-boundary-form">

### `boundary-form` — `T1`

[Source](../src/lints/rules/boundary-form/boundary-form.ts). In `.interfaces.ts`, an interface with an immediate `ExportKeyword` child is rejected. Top-level AST nodes are rejected unless their kind is import declaration, interface declaration, export declaration, syntax list or end-of-file. The intent is a small external-shape boundary. The predicate does not count export groups, require type-only exports, or prove that imported symbols are external. The inline-export predicate here differs from the parent-kind predicate in `types-in-type-files`.

</boundary-form>
<boundary-wraps-external id="catalogue-boundary-wraps-external">

### `boundary-wraps-external` — `F-T`

[Source](../src/lints/rules/boundary-wraps-external/boundary-wraps-external.ts). The `unanchoredArm` rejects boundary interfaces without an immediate heritage clause. The checker-backed `mintedLint` considers property/method signatures of interfaces with heritage and requires some checker base type to have a property with the same resolved name. A missing member symbol or absent bases makes this test fail.

This discourages inventing unrelated structure at an external boundary. It does not independently prove external package provenance, compare overridden member types for narrowing, or inspect call, construct and index signatures in the minted-member arm. The broader TypeScript checker may separately reject invalid inheritance, but that is a different guarantee.

</boundary-wraps-external>
<no-local-boundary-imports id="catalogue-no-local-boundary-imports">

### `no-local-boundary-imports` — `T1`

[Source](../src/lints/rules/no-local-boundary-imports/no-local-boundary-imports.ts). In `.interfaces.ts`, the rule rejects a string literal directly under an import declaration when the source text after the opening quote begins with `.` or `/`. It does not resolve locally mapped bare specifiers. Re-export sources, import types, dynamic imports and import-equals are outside this exact predicate. Its contribution is a lexical direction-of-dependency restriction.

</no-local-boundary-imports>
<consts-in-const-files id="catalogue-consts-in-const-files">

### `consts-in-const-files` — `T1`

[Source](../src/lints/rules/consts-in-const-files/consts-in-const-files.ts). Variable declarations whose parent has the const flag are checked by their resolved type, not initializer syntax. An exact primitive literal has string/number/boolean/bigint-literal flags and no union flag. Such a binding is rejected outside `.consts.ts`; inside that stratum, its first-child text must match `^[A-Z][A-Z0-9_]*$`.

Widened primitives, unions, null, undefined, objects and functions are outside this local classification. The rule does not require every `.consts.ts` declaration to be a literal or top-level, and does not enforce a sibling-file relationship. Misnaming is only checked once an exact literal is already in `.consts.ts`. It supports centralized named constants, not general compile-time constant evaluation.

</consts-in-const-files>
<styles-in-style-files id="catalogue-styles-in-style-files">

### `styles-in-style-files` — `T1`

[Source](../src/lints/rules/styles-in-style-files/styles-in-style-files.ts). Variable declarations are classified as CSS through symbols/aliases named `CSSProperties` or ending `CssProperties`; `Properties`/`PropertiesFallback` declarations under `/csstype/`; recursive base types; alias text mentioning the CSS names or references resolving to CSS bases; and callable return types reached recursively. Such terms must be in `.styles.ts`.

This is a mixed symbol, path and text heuristic. It does not characterize all CSS values, collect every inline expression, or inspect closure captures despite suggesting that captures become arguments. The practical invariant is placement of terms recognized by this classifier.

</styles-in-style-files>
<no-fiat-nominal id="catalogue-no-fiat-nominal">

### `no-fiat-nominal` — `F-T`

[Source](../src/lints/rules/no-fiat-nominal/no-fiat-nominal.ts). Rejects interfaces outside `.interfaces.ts`, enums, class declarations/expressions and module declarations. Boundary interfaces are the explicit exception. The aim is to avoid multiple declaration mechanisms and nominal identities without structural justification. The predicate is a vocabulary restriction; it does not establish that every class would be nominal or every accepted type has a constructive inhabitant.

</no-fiat-nominal>
<no-anonymous-object-type id="catalogue-no-anonymous-object-type">

### `no-anonymous-object-type` — `F-T`

[Source](../src/lints/rules/no-anonymous-object-type/no-anonymous-object-type.ts). Every type-literal AST is rejected. When its immediate parent is an intersection and an immediate sibling is `string`, `number`, `boolean`, `bigint`, `symbol`, a literal type or a template-literal type, a specialized diagnostic calls the intersection `never`; otherwise it reports an anonymous object shape.

The common enforced restriction is clear: author object-like types through permitted named products or boundary interfaces. The specialized diagnostic does not prove emptiness. Its predicate includes an empty object type intersected with a primitive, and never asks the checker whether the intersection is inhabited. The mathematical/TypeScript claim that every such intersection denotes `never` would be false.

</no-anonymous-object-type>
<no-identity-alias id="catalogue-no-identity-alias">

### `no-identity-alias` — `F-T`

[Source](../src/lints/rules/no-identity-alias/no-identity-alias.ts). Among nodes that are the final immediate child of a type alias, the rule rejects a node whose kind is in the implementation's keyword interval, or a type-reference node with zero `forEachChild` children. The latter is the exact source predicate behind the “bare reference” diagnostic; normal reference names can themselves be children, so the diagnostic is not evidence that every ordinary renaming alias is caught.

This is a local syntax screen, complemented by global `dedupe`. It does not resolve equivalent types, parenthesized aliases or generic identity instantiations.

</no-identity-alias>
<no-optional id="catalogue-no-optional">

### `no-optional` — `F-T`

[Source](../src/lints/rules/no-optional/no-optional.ts). Rejects a `QuestionToken` whose immediate parent is `PropertySignature`. Optional parameters, tuple elements, method signatures, mapped modifiers and optional chains are not this predicate; other rules may govern them. The intent is total authored products, but this rule alone does not prove totality of every accepted property type.

</no-optional>
<no-absent-forms id="catalogue-no-absent-forms">

### `no-absent-forms` — `F-T`

[Source](../src/lints/rules/no-absent-forms/no-absent-forms.ts). Rejects every `VoidExpression`. It rejects `VoidKeyword` and `UndefinedKeyword` only when their immediate parent is outside this list: union, conditional, mapped type, type alias, parameter, variable declaration, type parameter, function type, arrow, function declaration, method declaration/signature or constructor type.

This deliberately delegates many type positions to other families. It is not a blanket ban on void/undefined and does not analyze identifier spelling, inferred undefined or the runtime possibility of absence. The intended authored absence vocabulary is enforced compositionally, with explicit boundary/effect exceptions.

</no-absent-forms>
<no-unknown id="catalogue-no-unknown">

### `no-unknown` — `F-T`

[Source](../src/lints/rules/no-unknown/no-unknown.ts). Rejects authored `UnknownKeyword` outside `.interfaces.ts`. It permits boundary `unknown` and does not itself inspect inferred unknown, external aliases, generic instantiations resolving to unknown, or `any`. It removes one authored escape hatch, rather than proving that every information gap is absent.

</no-unknown>
<no-hidden-axis id="catalogue-no-hidden-axis">

### `no-hidden-axis` — `T11`

[Source](../src/lints/rules/no-hidden-axis/no-hidden-axis.ts). An alias is reported if its subtree contains any type parameter and also contains `StringKeyword` or `NumberKeyword` with immediate parent `TemplateLiteralType`. The intended concern is a wide interpolation hidden beside a declared generic axis.

“Generic” includes any descendant type parameter, not just an alias parameter. The wide-type test is immediate-parent syntax, not semantic width. Ordinary template ASTs can place the keyword beneath `TemplateLiteralTypeSpan`, so this predicate must not be summarized as proving every wide template hole is explicit. Aliases hiding width and other scalar types are not resolved here.

</no-hidden-axis>
<valid-type-params id="catalogue-valid-type-params">

### `valid-type-params` — `T3`

[Source](../src/lints/rules/valid-type-params/valid-type-params.ts). A type parameter not immediately owned by a mapped type or infer type requires a non-null constraint and must have no default type. Mapped and inferred binders are exempt from both arms. This provides explicit bounds and avoids defaulted instantiation choices; it does not establish finiteness, meaningfulness, variance, relevance or inhabitance of those bounds.

</valid-type-params>
<valid-tuple id="catalogue-valid-tuple">

### `valid-tuple` — `T6`

[Source](../src/lints/rules/valid-tuple/valid-tuple.ts). Rejects every named tuple member and every tuple type with an empty immediate child bag. It does not itself prohibit variadic or optional components or prove fixed arity. Positional spelling is a canonicalization policy. Excluding the empty tuple is a language choice: an empty dependent product is mathematically meaningful as a unit type.

</valid-tuple>
<no-overloads id="catalogue-no-overloads">

### `no-overloads` — `T8`

[Source](../src/lints/rules/no-overloads/no-overloads.ts). For each type alias in owned program files, retrieves its checker type and counts call signatures; a count above one is rejected. Missing types count as zero. Interfaces, overloaded declarations, construct signatures and callable fields inside products are not independently enumerated by this arm. A single call signature reduces ad hoc callable alternatives but is not evidence of a single inhabitant.

</no-overloads>
<jsx-depth id="catalogue-jsx-depth">

### `jsx-depth` — `E2`

[Source](../src/lints/rules/jsx-depth/jsx-depth.ts). JSX elements, self-closing elements and fragments are deep when they have more than one JSX ancestor. Function declarations/expressions, methods and arrows are flagged when their owned explicit return contains deep JSX, or when an expression-bodied arrow contains it. Explicit-return ownership uses the nearest function ancestor; JSX-ancestor counting itself is not reset at function boundaries.

The rule limits syntactic return-tree depth and encourages components. It does not measure rendered DOM depth or expand called components, and does not independently diagnose every non-returned JSX expression.

</jsx-depth>
<max-indentation id="catalogue-max-indentation">

### `max-indentation` — `E2`

[Source](../src/lints/rules/max-indentation/max-indentation.ts). A line whose leading whitespace string-length exceeds `12` is reported unless it is blank, starts after trimming with `//` or `/*`, or starts in carried block-comment/template state. Block state follows substring delimiters; template state toggles on an odd backtick count when outside a block comment.

This is a text scanner, not an AST-depth or visual-column theorem. Tabs each contribute one string unit, and quoted delimiters/escaped backticks are not fully lexed. ESLint's four-space indentation rule is separate. These line findings are not removed by sanctioned-effect filtering.

</max-indentation>
<provenance-comments id="catalogue-provenance-comments">

### `provenance-comments` — `D11`

[Source](../src/lints/rules/provenance-comments/provenance-comments.ts). Leading/trailing scanner comment ranges at visited AST nodes are deduplicated by start offset, then checked against provenance regexes. These recognize numbered task/ticket/issue/bug/PR/MR references; fixes/closes/resolves references; numbered phase/sprint/session/wave markers; temporal session/sprint/wave phrases; selected change-history phrases; “added by”, “changed during”, “as per discussion”; uppercase `TODO(`; and uppercase tracker keys such as `ABC-123`.

The tracker-key arm is suppressed if the same entire comment contains an `ANSI`, `CRC`, `CVE`, `ECMA`, `IEEE`, `ISO`, `RFC`, `SHA` or `UTF` numbered marker. Other provenance arms still apply. Most regexes are case-insensitive; owner TODO and tracker/standard patterns are case-sensitive. The rule removes selected process history from source context. It does not ban all comments or prove that remaining comments, requirements and implementation are mutually consistent. These are line findings and remain outside effect suppression.

</provenance-comments>

</remaining-families>
<style-layer id="catalogue-style-layer">

## CLI and ESLint rules

The CLI adds an `E2` file-prefix rule outside the rule directories: when selected files share the text before the first dot in their basename, every such file must be in one common directory whose basename equals that prefix. The comparison uses the selected file set, so narrowing the invocation changes the peers visible to this check. See [cli.ts](../src/engine/cli/cli.ts), lines `219–275`.

The ESLint configuration is fixed in [cli.ts](../src/engine/cli/cli.ts), lines `406–506`, with selectors/messages in [cli.consts.ts](../src/engine/cli/cli.consts.ts). It uses the TypeScript ESLint parser for `.ts` and `.tsx`, disables inline configuration, and supplies no project parser option. Its rule IDs are separate from the native codes.

| Rule or selector | Configured policy and practical scope |
| --- | --- |
| `complexity` | Error above cyclomatic complexity `2`; an ESLint measure, not a whole-program complexity bound. |
| `no-restricted-syntax`: `Set`, `Map`, `Record` | Reject unqualified type-reference heads named `Set`, `Map`, or `Record`, and unqualified `new Set`/`new Map` expressions. |
| `no-restricted-syntax`: loops | Reject `for`, `for-in`, `for-of`, `while`, and `do-while` statements. Recursion is not thereby eliminated. |
| `no-restricted-syntax`: local structures | Reject a direct object initializer containing a `Property` under a variable declaration inside a block; reject direct JSX element/fragment initializers in that position. The selectors do not mean that every nested object expression is forbidden. |
| `@stylistic/max-len` | Error above `80` code characters with plugin defaults for other options. |
| `@stylistic/indent` | Four-space indentation. This composes with the native maximum-leading-width check. |
| `@typescript-eslint/explicit-function-return-type` | Enabled with defaults; same-line sanctioned-effect suppression is applied afterward. |
| `@typescript-eslint/typedef` | Explicit variable-declaration types. |
| `@typescript-eslint/no-unused-vars` | Enabled with plugin defaults. |
| `@typescript-eslint/array-type` | Generic array spelling; diagnostics suggesting `ReadonlyArray<` are removed afterward. |
| `@typescript-eslint/ban-ts-comment` | `ts-expect-error`, `ts-ignore`, and `ts-nocheck` are configured as forbidden. |
| `@eslint-community/eslint-comments/no-use` | No allowed ESLint directive comments. |
| `@typescript-eslint/naming-convention` | Interfaces use PascalCase with `I` prefix; type aliases use PascalCase with `T` prefix. No general value-naming convention is configured here. |

The pinned dependency is `eslint-plugin-react-hooks` `7.1.1`, recorded in [package.json](../package.json). Its recommended rules are spread into the configuration, then `exhaustive-deps` is disabled and `incompatible-library`/`unsupported-syntax` are promoted to error. The installed package's [rule-category table](../node_modules/eslint-plugin-react-hooks/cjs/eslint-plugin-react-hooks.development.js), lines `18085–18335`, and [recommended assembly](../node_modules/eslint-plugin-react-hooks/cjs/eslint-plugin-react-hooks.development.js), lines `55414–55438`, produce the following enabled inventory:

| React Hooks rule | Concern |
| --- | --- |
| `rules-of-hooks` | Hook calling structure. |
| `config` | Compiler configuration validity. |
| `gating` | Compiler gating configuration. |
| `error-boundaries` | Child-component error handling. |
| `globals` | Global mutation during render. |
| `immutability` | Mutation of React values treated as immutable. |
| `purity` | Known impure operations in components/hooks. |
| `refs` | Ref usage, including render-time access. |
| `set-state-in-effect` | Synchronous state setting in effects. |
| `set-state-in-render` | State setting during render. |
| `static-components` | Component creation during rendering. |
| `preserve-manual-memoization` | Preservation of authored memoization. |
| `use-memo` | `useMemo` usage. |
| `incompatible-library` | Libraries incompatible with memoization. |
| `unsupported-syntax` | Syntax unsupported by the React compiler. |

All listed enabled rules are errors in the final configuration. Their concern descriptions are not a full reimplementation of the upstream analyses; their exact behavior belongs to the pinned plugin. They do not establish functional purity for arbitrary non-React TypeScript functions. `component-hook-factories` is not in this version's recommended assembly, and `exhaustive-deps` is explicitly off despite originating in the recommended configuration.

</style-layer>
<interpretation id="catalogue-interpretation">

## What the catalogue establishes

The implemented system combines a restricted authoring vocabulary, named type/term intermediates, positional staged arrows, selective checker relations, observed-use narrowing and architectural heuristics. Those are concrete and useful constraints on generation. They are also distinct from the hoped-for semantic endpoint.

No rule currently supplies a general variance proof; no rule proves that every mapped domain is a finite index set; no rule proves that an arbitrary function type has exactly one inhabitant; no rule establishes confluence of canonicalization; and no rule compares arbitrary function implementations for extensional equality. TypeScript mutual assignability supplies the broadest existing equivalence approximation, chiefly for type aliases. The totality screen and cardinality screens can motivate formal lemmas only after their premises are made explicit and the implementation is shown to enforce those premises.

These limits are statements about the inspected predicates, not demonstrations that every apparent local omission is exploitable through the whole grammar. Any proposed counterexample needs validation against the composed current pipeline, its effect filters, TypeScript checking and ESLint before it is classified as an admitted program.

</interpretation>
</rule-catalogue>
