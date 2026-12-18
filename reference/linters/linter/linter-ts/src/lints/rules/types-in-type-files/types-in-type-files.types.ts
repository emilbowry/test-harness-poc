import type {
    INativeChecker,
    INativeNode,
    INativeProject,
    INativeSymbol,
} from "../../../engine/native/native.interfaces.ts";
import type {
    TDedupeBatch,
    TNativeFinding,
    TProjectOf,
} from "../dedupe/dedupe.types.ts";
import type { IRefHandle } from "../refine/refine.interfaces.ts";
import type {
    THeldEntriesArgs,
    TMaybeNode,
} from "../refine/refine.types.ts";
import type {
    TDomainFact,
    TDomainFactG,
    TDomainFactHeadArg,
} from "../valid-mapped-pi/valid-mapped-pi.types.ts";

type TMaybeSymbol = INativeSymbol | null;

type TStrayAliasFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "type alias declared outside the type stratum",
    "move the alias into the sibling types file; import type it"
>;

type TInlineExportFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "inline exported type declaration scatters the surface",
    "declare unexported; add the name to the one grouped export"
>;

type TTermCodeFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "term code inside a type stratum file",
    "move term code to a term file; the stratum is declarations"
>;

type TExternalImportFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "external import in a types file leaks an unwrapped boundary",
    "wrap the external shape in a sibling interfaces file; import it"
>;

type TConstAliasFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "literal const type is not a named types-file alias",
    "declare the literal alias in the sibling types file; annotate with it"
>;

type TMaybeSymbolArg = [TMaybeSymbol];

type TSymbolAliasArgs<TChecker extends INativeChecker> = [
    TChecker,
    INativeSymbol,
];

type TMaybeAliasArgs<TChecker extends INativeChecker> = [
    TChecker,
    TMaybeSymbol,
];

type TSymbolBatch<TChecker extends INativeChecker> = [
    TMaybeSymbol,
    TChecker,
];

type TAliasRefBatch<TChecker extends INativeChecker> = [boolean, TChecker];

type TSymbolOnlyOf<TSymbol extends INativeSymbol> = [TSymbol];

type TDeclarationsBatch<TSymbol extends INativeSymbol> = [
    Array<IRefHandle>,
    TSymbol,
];

type TDeclDrainPair<TList extends Array<IRefHandle>> = [
    TList,
    INativeSymbol,
];

type TDeclDrainArg<TList extends Array<IRefHandle>> = [
    TDeclDrainPair<TList>,
];

type THandleArg = [IRefHandle];

type TAliasFoldPair<TChecker extends INativeChecker> = [
    TChecker,
    Array<TDomainFact>,
];

type TAliasFoldArgs<TChecker extends INativeChecker> = [
    TAliasFoldPair<TChecker>,
    INativeNode,
];

type TAliasFactsBatch<TProject extends INativeProject> = [
    Array<TDomainFact>,
    TProject,
];

type TAliasArmArgs<TPath extends string> = [Array<TDomainFact>, TPath];

type TKeptAliasArgs<TFact extends TDomainFact> = [TFact, boolean];

type TKeptAliasStep = <TFact extends TDomainFact>(
    ...args: TKeptAliasArgs<TFact>
) => Array<TFact>;

type TPresentSymbolsBatch<TMaybe extends TMaybeSymbol> = [
    Array<INativeSymbol>,
    TMaybe,
];

type TMaybeSymbolOf<TMaybe extends TMaybeSymbol> = [TMaybe];

type TPresentSymbolsStep = <TMaybe extends TMaybeSymbol>(
    ...args: TMaybeSymbolOf<TMaybe>
) => TPresentSymbolsBatch<TMaybe>;

type TMaybeSymbolProbeStep = (...args: TMaybeSymbolArg) => boolean;

type TSymbolArg = [INativeSymbol];

type TSymbolMaskStep = (...args: TSymbolArg) => number;

type TSymbolProbeStep = (...args: TSymbolArg) => boolean;

type THandleProbeStep = (...args: THandleArg) => boolean;

type TSymbolAtStep = <TChecker extends INativeChecker>(
    ...args: THeldEntriesArgs<TChecker>
) => TSymbolBatch<TChecker>;

type TNodeSymbolStep = <TChecker extends INativeChecker>(
    ...args: TSymbolNodeArgs<TChecker>
) => TSymbolBatch<TChecker>;

type TSymbolNodeArgs<TChecker extends INativeChecker> = [
    TChecker,
    INativeNode,
];

type TSymbolAliasStep = <TChecker extends INativeChecker>(
    ...args: TSymbolAliasArgs<TChecker>
) => TSymbolBatch<TChecker>;

type TMaybeAliasStep = <TChecker extends INativeChecker>(
    ...args: TMaybeAliasArgs<TChecker>
) => TSymbolBatch<TChecker>;

type TAliasRefStep = <TChecker extends INativeChecker>(
    ...args: TSymbolNodeArgs<TChecker>
) => TAliasRefBatch<TChecker>;

type TDeclarationsStep = <TSymbol extends INativeSymbol>(
    ...args: TSymbolOnlyOf<TSymbol>
) => TDeclarationsBatch<TSymbol>;

type TDeclDrainStep = <TList extends Array<IRefHandle>>(
    ...args: TDeclDrainArg<TList>
) => TList;

type TAliasFoldStep = <TChecker extends INativeChecker>(
    ...args: TAliasFoldArgs<TChecker>
) => TAliasFoldPair<TChecker>;

type TAliasFactsStep = <TProject extends INativeProject>(
    ...args: TProjectOf<TProject>
) => TAliasFactsBatch<TProject>;

type TAliasArmStep = <TPath extends string>(
    ...args: TAliasArmArgs<TPath>
) => TDedupeBatch<TPath>;

type TConstAliasStep = <TNode extends INativeNode>(
    ...args: TDomainFactHeadArg<TNode>
) => TConstAliasFinding<TNode>;
export type {
    TAliasArmArgs,
    TAliasArmStep,
    TAliasFactsBatch,
    TAliasFactsStep,
    TAliasFoldArgs,
    TAliasFoldPair,
    TAliasFoldStep,
    TAliasRefBatch,
    TAliasRefStep,
    TConstAliasFinding,
    TConstAliasStep,
    TDeclarationsBatch,
    TDeclarationsStep,
    TDeclDrainArg,
    TDeclDrainPair,
    TDeclDrainStep,
    TExternalImportFinding,
    THandleArg,
    THandleProbeStep,
    TInlineExportFinding,
    TKeptAliasArgs,
    TKeptAliasStep,
    TMaybeNode,
    TMaybeSymbol,
    TMaybeAliasArgs,
    TMaybeAliasStep,
    TMaybeSymbolArg,
    TMaybeSymbolOf,
    TMaybeSymbolProbeStep,
    TNodeSymbolStep,
    TPresentSymbolsBatch,
    TPresentSymbolsStep,
    TStrayAliasFinding,
    TSymbolAliasArgs,
    TSymbolAliasStep,
    TSymbolMaskStep,
    TSymbolProbeStep,
    TSymbolAtStep,
    TSymbolBatch,
    TSymbolNodeArgs,
    TSymbolOnlyOf,
    TTermCodeFinding,
    TDomainFactG,
};
