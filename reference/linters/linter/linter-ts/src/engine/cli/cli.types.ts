import type {
    INativeNode,
    INativeSourceFile,
} from "../native/native.interfaces.ts";
import type { TProductionId } from "../../lints/core/finding/finding.types.ts";
import type {
    TDedupeBatch,
    TFileOf,
    TNativeFinding,
    TNativeFindingList,
} from "../../lints/rules/dedupe/dedupe.types.ts";
import type {
    TNativeLocatedArgs,
} from "../../lints/rules/totality/totality.types.ts";
import type {
    INativeProject,
} from "../native/native.interfaces.ts";
import type { TProjectOf } from "../../lints/rules/dedupe/dedupe.types.ts";
import type {
    TProjectFacts,
} from "../pipeline/pipeline.types.ts";
import type {
    TNativeNodeArg,
} from "../native/native.types.ts";
import type {
    TLineFinding,
    TLineFindingList,
} from "../../lints/rules/max-indentation/max-indentation.types.ts";
import type {
    ILintResult,
    ILinterConfig,
} from "../style/style.interfaces.ts";
import type {
    TLintMessageArg,
    TMsgPair,
} from "../style/style.types.ts";

type TStyleRules = NonNullable<ILinterConfig["rules"]>;

type TRestrictedSyntaxConfig = TStyleRules["no-restricted-syntax"];

type TBannedContainerTypeMessage =
    "banned container or readonly type vocabulary";

type TBannedRecordTypeMessage =
    `${"banned record type vocabulary; use an interface"} ${
        "for external API shapes or a dependent finite Pi type"
    }: ${"{[k in T]: V<k>}"} or ${"{[k in T as R<k>]: V<k>}"}`;

type TBannedNewMessage = "banned container constructor";

type TBannedLoopMessage =
    "banned loop statement; fold or map a named step instead";

type TForSelector = "ForStatement";

type TForInSelector = "ForInStatement";

type TForOfSelector = "ForOfStatement";

type TWhileSelector = "WhileStatement";

type TSeedScope = ".";

type TDoWhileSelector = "DoWhileStatement";

type TLocalStructMessage = "Object terms must be module-level factories.";

type TLocalJsxMessage = "JSX terms must be module-level components.";

type TSetTypeSelector = "TSTypeReference[typeName.name='Set']";

type TMapTypeSelector = "TSTypeReference[typeName.name='Map']";

type TRecordTypeSelector = "TSTypeReference[typeName.name='Record']";

type TSetNewSelector = "NewExpression[callee.name='Set']";

type TMapNewSelector = "NewExpression[callee.name='Map']";

type TBlockVariableSelector = "BlockStatement VariableDeclaration >";

type TVariableInitSelector = "VariableDeclarator >";

type TObjectExpressionSelector = "ObjectExpression:has(Property)";

type TJsxElementSelector = "JSXElement";

type TJsxFragmentSelector = "JSXFragment";

type TSelectorSeparator = " ";

type TReadonlyArraySuggestion = "ReadonlyArray<";

type TReferencesIgnore = "references/**";

type TNestedReferencesIgnore = "**/references/**";

type TScopedFileG<
    TFile extends INativeSourceFile,
    TPath extends string,
> = [TFile, TPath];

type TScopedPairArgG<TPath extends string> = [
    TScopedFileG<INativeSourceFile, TPath>,
];

type TScopedFile = TScopedFileG<INativeSourceFile, string>;

type TScopedFileArg = [INativeSourceFile];

type TScopedPairArg = [TScopedFile];

type TExitCode = 0 | 1;

type TSummary = `${string} finding(s)\n`;

type TReport = "lint: no findings\n" | TSummary;

type TPathLine<TPath extends string> = `${TPath}:${string}`;

type TBareFinding<TC extends string, TR extends string> = [
    INativeNode,
    TProductionId,
    TC,
    TR,
];

type TFindingLine<TC extends string, TR extends string> =
    `${string}:${number} ${TC}\n    rewrite: ${TR}`;

type TFindingArgG<TC extends string, TR extends string> = [
    TNativeFinding<INativeNode, TC, TR>,
];

type TBareFindingArg<TC extends string, TR extends string> = [
    TBareFinding<TC, TR>,
];

type TLocatedArg<TPath extends string> = [TNativeLocatedArgs<TPath>];

type TBatch<TList extends TNativeFindingList> = [TList, string];

type TBatchArg<TList extends TNativeFindingList> = [TBatch<TList>];

type TResultArg<TR extends ILintResult> = [TR];

type TResultScoped<TR extends ILintResult> = [TR, string];

type TLocResult<TPath extends string> = [ILintResult, TPath];

type TLocResultArg<TPath extends string> = [TLocResult<TPath>];

type TMsgPairArg<TPath extends string> = [TMsgPair<TPath>];

type TLintableStep = (...args: TScopedFileArg) => boolean;

type TInScopeStep = (...args: TScopedPairArg) => boolean;

type TScopeFileStep = <TFile extends INativeSourceFile>(
    ...args: TFileOf<TFile>
) => TScopedFileG<TFile, string>;

type TScopedRuleStep = <TPath extends string>(
    ...args: TLocatedArg<TPath>
) => TDedupeBatch<TPath>;

type TDrainStep = <TList extends TNativeFindingList>(
    ...args: TBatchArg<TList>
) => TList;

type TBareStep = <TC extends string, TR extends string>(
    ...args: TFindingArgG<TC, TR>
) => TBareFinding<TC, TR>;

type TFindingLineStep = <TC extends string, TR extends string>(
    ...args: TBareFindingArg<TC, TR>
) => TFindingLine<TC, TR>;

type TResultScopeStep = <TR extends ILintResult>(
    ...args: TResultArg<TR>
) => TResultScoped<TR>;

type TFoldPairStep = <TPath extends string>(
    ...args: TLocResultArg<TPath>
) => Array<TMsgPair<TPath>>;

type TStyleLineStep = <TPath extends string>(
    ...args: TMsgPairArg<TPath>
) => TPathLine<TPath>;

type TFindingArg = [TNativeFinding<INativeNode, string, string>];


type TTextsWith<TText extends string> = [Array<string>, TText];

type TScopeFoldArgs<TText extends string> = [TTextsWith<TText>, TText];

type TScopeFoldStep = <TText extends string>(
    ...args: TScopeFoldArgs<TText>
) => TTextsWith<TText>;

type TProjectFilesBatch<TProject extends INativeProject> = [
    Array<INativeSourceFile>,
    TProject,
];

type TProjectFilesStep = <TProject extends INativeProject>(
    ...args: TProjectOf<TProject>
) => TProjectFilesBatch<TProject>;

type TFileListBatch<TList extends Array<INativeSourceFile>> = [
    TList,
    INativeProject,
];

type TProjectFilesArg<TList extends Array<INativeSourceFile>> = [
    TFileListBatch<TList>,
];

type TProjectFilesDrainStep = <TList extends Array<INativeSourceFile>>(
    ...args: TProjectFilesArg<TList>
) => TList;

type TFactsBatchArg<TFacts extends TProjectFacts> = [
    TFactsHeld<TFacts>,
];

type TFactsHeld<TFacts extends TProjectFacts> = [TFacts, INativeProject];

type TProjectFactsDrainStep = <TFacts extends TProjectFacts>(
    ...args: TFactsBatchArg<TFacts>
) => TFacts;

type TPathFound<TPath extends string> = [
    INativeSourceFile,
    TPath,
    TNativeFindingList,
];

type TFileFoldArgs<TPath extends string> = [
    TPathFound<TPath>,
    TProjectFacts,
];

type TFileFoldFindingsStep = <TPath extends string>(
    ...args: TFileFoldArgs<TPath>
) => TPathFound<TPath>;

type TSanctionedStage = (
    ...args: TNativeNodeArg<INativeNode>
) => TProjectProbeStep;

type TProjectProbeStep = (
    ...args: TProjectOf<INativeProject>
) => boolean;


type TFindingBoolStep = (...args: TFindingArg) => boolean;

type TMsgBoolStep = (...args: TLintMessageArg) => boolean;


type TPairFileStep = (...args: TMsgPairArg<string>) => TInScopeStep;

type TPairBoolStep = (...args: TMsgPairArg<string>) => boolean;

type TScopedMatchStep = (...args: TScopedPairArg) => TInScopeStep;

type TPrefixFinding = TNativeFinding<
    INativeSourceFile,
    "duplicate file prefix is not enclosed in its single prefix folder",
    "move files with this prefix into one folder named for it"
>;

type TPrefixFindingList = Array<TPrefixFinding>;

type TPrefixFindingBatch<TPath extends string> = [
    TPrefixFindingList,
    TPath,
];

type TPrefixBatchStep = <TPath extends string>(
    ...args: TScopedPairArgG<TPath>
) => TPrefixFindingBatch<TPath>;

type TScopedLineStep = <TPath extends string>(
    ...args: TLocatedArg<TPath>
) => TLineFindingList<TPath>;

type TLineRowArg<TC extends string, TR extends string> = [
    TLineFinding<string, TC, TR>,
];

type TLineRenderStep = <TC extends string, TR extends string>(
    ...args: TLineRowArg<TC, TR>
) => TFindingLine<TC, TR>;

export type {
    TProjectProbeStep,
    TSanctionedStage,
    TProjectFactsDrainStep,
    TFactsBatchArg,
    TFactsHeld,
    TFileFoldArgs,
    TFileFoldFindingsStep,
    TFileListBatch,
    TPathFound,
    TProjectFilesArg,
    TProjectFilesBatch,
    TProjectFilesDrainStep,
    TProjectFilesStep,
    TBareStep,
    TBannedContainerTypeMessage,
    TBannedLoopMessage,
    TBannedNewMessage,
    TBannedRecordTypeMessage,
    TBlockVariableSelector,
    TDoWhileSelector,
    TDrainStep,
    TExitCode,
    TFindingBoolStep,
    TFindingLineStep,
    TLineRenderStep,
    TScopedLineStep,
    TFoldPairStep,
    TForInSelector,
    TForOfSelector,
    TForSelector,
    TInScopeStep,
    TJsxElementSelector,
    TJsxFragmentSelector,
    TLintableStep,
    TLocalJsxMessage,
    TLocalStructMessage,
    TMapNewSelector,
    TMapTypeSelector,
    TMsgBoolStep,
    TNestedReferencesIgnore,
    TObjectExpressionSelector,
    TPairBoolStep,
    TPairFileStep,
    TPrefixBatchStep,
    TReadonlyArraySuggestion,
    TRecordTypeSelector,
    TReferencesIgnore,
    TReport,
    TRestrictedSyntaxConfig,
    TResultScopeStep,
    TScopeFoldStep,
    TSeedScope,
    TTextsWith,
    TScopedFile,
    TScopedMatchStep,
    TScopeFileStep,
    TScopedRuleStep,
    TSelectorSeparator,
    TSetNewSelector,
    TSetTypeSelector,
    TStyleLineStep,
    TSummary,
    TVariableInitSelector,
    TWhileSelector,
};
