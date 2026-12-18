import comments from "@eslint-community/eslint-plugin-eslint-comments";
import stylistic from "@stylistic/eslint-plugin";
import { ESLint } from "eslint";
import reactHooks from "eslint-plugin-react-hooks";
import { basename, dirname, relative } from "node:path";
import tseslint from "typescript-eslint";
import {
    BANNED_CONTAINER_TYPE_MESSAGE,
    BANNED_LOOP_MESSAGE,
    BANNED_NEW_MESSAGE,
    BANNED_RECORD_TYPE_MESSAGE,
    BLOCK_VARIABLE_SELECTOR,
    DO_WHILE_SELECTOR,
    FOR_IN_SELECTOR,
    FOR_OF_SELECTOR,
    FOR_SELECTOR,
    JSX_ELEMENT_SELECTOR,
    JSX_FRAGMENT_SELECTOR,
    LOCAL_JSX_MESSAGE,
    LOCAL_STRUCT_MESSAGE,
    MAP_NEW_SELECTOR,
    MAP_TYPE_SELECTOR,
    NESTED_REFERENCES_IGNORE,
    OBJECT_EXPRESSION_SELECTOR,
    READONLY_ARRAY_SUGGESTION,
    RECORD_TYPE_SELECTOR,
    REFERENCES_IGNORE,
    SEED_SCOPE,
    SELECTOR_SEPARATOR,
    SET_NEW_SELECTOR,
    SET_TYPE_SELECTOR,
    VARIABLE_INIT_SELECTOR,
    WHILE_SELECTOR,
} from "./cli.consts.ts";
import type {
    INativeNode,
    INativeProject,
    INativeSourceFile,
} from "../native/native.interfaces.ts";
import { openSession } from "../native/native.ts";
import type {
    TNativeIsNodeStep,
    TNativeKindStage,
    TNativeNodeNumStep,
    TOpenStep,
} from "../native/native.types.ts";
import type {
    TNativeFindingList,
} from "../../lints/rules/dedupe/dedupe.types.ts";
import {
    foldFiles,
    nodesUnder,
    ownFileName,
} from "../../lints/rules/dedupe/dedupe.ts";
import type {
    TFileFoldStep,
} from "../../lints/rules/dedupe/dedupe.types.ts";
import type {
    TIsTextStep,
} from "../../lints/rules/provenance-comments/provenance-comments.types.ts";
import { LINE_ORIGIN } from
    "../../lints/rules/provenance-comments/provenance-comments.consts.ts";
import {
    collectProjectFacts,
    factArmFindings,
    graphArmFindings,
    lineArmFindings,
} from "../pipeline/pipeline.ts";
import type {
    TIndentBatch,
    TLineFindingList,
    TTrimStep,
} from "../../lints/rules/max-indentation/max-indentation.types.ts";
import type {
    TFileArmStep,
    TProjectFacts,
} from "../pipeline/pipeline.types.ts";
import {
    isSanctionedEffect,
    isSuppressibleNestedCall,
} from "../../lints/exceptions/effect-backdoor/effect-backdoor.ts";
import type {
    TBareStep,
    TDrainStep,
    TExitCode,
    TFindingBoolStep,
    TFindingLineStep,
    TLineRenderStep,
    TScopedLineStep,
    TFoldPairStep,
    TInScopeStep,
    TLintableStep,
    TMsgBoolStep,
    TPairBoolStep,
    TPairFileStep,
    TPrefixBatchStep,
    TReport,
    TRestrictedSyntaxConfig,
    TFileFoldFindingsStep,
    TPathFound,
    TProjectFactsDrainStep,
    TProjectProbeStep,
    TSanctionedStage,
    TProjectFilesDrainStep,
    TProjectFilesStep,
    TResultScopeStep,
    TScopeFoldStep,
    TTextsWith,
    TScopedFile,
    TScopedMatchStep,
    TScopedRuleStep,
    TScopeFileStep,
    TStyleLineStep,
    TSummary,
} from "./cli.types.ts";
import { matches } from "../scope/scope.ts";
import type {
    IESLint,
    IGlobalIgnores,
    ILinterConfig,
    ILintResult,
} from "../style/style.interfaces.ts";
import { foldMessages } from "../style/style.ts";
import type { TMsgPair } from "../style/style.types.ts";

const isLintable: TLintableStep = (...args) => {
    const declared: ReturnType<TIsTextStep> = args[0].fileName
        .endsWith(".d.ts");
    const vendored: ReturnType<TIsTextStep> = args[0].fileName
        .includes("node_modules");
    return !declared && !vendored;
};

const session: ReturnType<TOpenStep> = openSession({
    openProjects: ["tsconfig.json"],
});

const projects: Array<INativeProject> = session[2] === null
    ? []
    : [session[2]];

const root: ReturnType<typeof process.cwd> = process.cwd();

const rawScopes: Array<string> = process.argv.slice(2);

const wholeTree: Array<"."> = ["."];

const toRootRelative: TTrimStep = (...args) => [
    args[0].startsWith("/") ? relative(root, args[0]) : args[0],
    args[0],
];

const toBareHead: TTrimStep = (...args) => [
    args[0].replace(/^(?:\.\/)+/u, ""),
    args[0],
];

const toBareTail: TTrimStep = (...args) => [
    args[0].replace(/\/+$/u, ""),
    args[0],
];

const isEmptyText: TIsTextStep = (...args) =>
    args[0].length === wholeTree.slice(1).length;

const toWholeTreeScope: TTrimStep = (...args) => [
    isEmptyText(args[0]) ? SEED_SCOPE : args[0],
    args[0],
];

const toCanonicalScope: TTrimStep = (...args) => {
    const rooted: ReturnType<TTrimStep> = toRootRelative(args[0]);
    const beheaded: ReturnType<TTrimStep> = toBareHead(rooted[0]);
    const betailed: ReturnType<TTrimStep> = toBareTail(beheaded[0]);
    const whole: ReturnType<TTrimStep> = toWholeTreeScope(betailed[0]);
    return [whole[0], args[0]];
};

const foldScope: TScopeFoldStep = (...args) => {
    const held: ReturnType<TTrimStep> = toCanonicalScope(args[1]);
    return [args[0][0].concat([held[0]]), args[1]];
};

const seededScopes: TTextsWith<string> = [[], SEED_SCOPE];

const scopes: Array<string> = rawScopes.length === 0
    ? wholeTree
    : rawScopes.reduce(foldScope, seededScopes)[0];

const isInScope: TInScopeStep = (...args) => matches(args[0][1], scopes);

const filesInner: TScopeFileStep = (...args) => {
    const abs: ReturnType<typeof relative> = args[0].fileName;
    return [args[0], relative(root, abs)];
};

const filesOf: TProjectFilesStep = (...args) => {
    const names: Array<string> = args[0].program.getSourceFileNames()
        .slice();
    const owned: TIsTextStep = ownFileName(args[0].program);
    const kept: Array<string> = names.filter(owned);
    const seeded: ReturnType<TFileFoldStep> = [args[0].program, []];
    const folded: ReturnType<TFileFoldStep> = kept
        .reduce(foldFiles, seeded);
    return [folded[1], args[0]];
};

const drainProjectFiles: TProjectFilesDrainStep = (...args) => args[0][0];

const sourceFiles: Array<INativeSourceFile> = projects
    .map(filesOf)
    .flatMap(drainProjectFiles);

const files: Array<TScopedFile> = sourceFiles
    .filter(isLintable)
    .map(filesInner)
    .filter(isInScope);

const drainFacts: TProjectFactsDrainStep = (...args) => args[0][0];

const projectFacts: Array<TProjectFacts> = projects
    .map(collectProjectFacts)
    .map(drainFacts);

const samePrefix: TScopedMatchStep = (...args) =>
    (...inner) =>
        basename(inner[0][1]).replace(/\..*$/u, "") ===
        basename(args[0][1]).replace(/\..*$/u, "");

const sameDirectory: TScopedMatchStep = (...args) =>
    (...inner) => dirname(inner[0][1]) === dirname(args[0][1]);

const hasDuplicatePrefix: TInScopeStep = (...args) => {
    const matchesPrefix: TInScopeStep = samePrefix(args[0]);
    return files.filter(matchesPrefix).length > 1;
};

const parentIsPrefixFolder: TInScopeStep = (...args) => {
    const directory: ReturnType<typeof dirname> = dirname(args[0][1]);
    const parent: ReturnType<typeof basename> = basename(directory);
    const prefix: ReturnType<typeof basename> = basename(args[0][1])
        .replace(/\..*$/u, "");
    return parent === prefix;
};

const prefixGroupSharesDirectory: TInScopeStep = (...args) => {
    const matchesDirectory: TInScopeStep = sameDirectory(args[0]);
    const matchesPrefix: TInScopeStep = samePrefix(args[0]);
    return files.filter(matchesPrefix).every(matchesDirectory);
};

const prefixFolderMatchesGroup: TInScopeStep = (...args) =>
    parentIsPrefixFolder(args[0]) &&
    prefixGroupSharesDirectory(args[0]);

const hasInvalidPrefixFolder: TInScopeStep = (...args) =>
    hasDuplicatePrefix(args[0]) &&
    !prefixFolderMatchesGroup(args[0]);

const prefixBatch: TPrefixBatchStep = (...f) => [
    hasInvalidPrefixFolder(f[0])
        ? [[
            f[0][0],
            "E2",
            "duplicate file prefix is not enclosed in its single prefix folder",
            "move files with this prefix into one folder named for it",
            null,
        ]]
        : [],
    f[0][1],
];

const foldFileFindings: TFileFoldFindingsStep = (...args) => {
    const found: ReturnType<TFileArmStep> = factArmFindings(
        args[1],
        args[0][0],
        args[0][1],
    );
    const grown: TNativeFindingList = args[0][2].concat(found[0]);
    return [args[0][0], args[0][1], grown];
};

const foldGraphFindings: TFileFoldFindingsStep = (...args) => {
    const found: ReturnType<TFileArmStep> = graphArmFindings(
        args[1],
        args[0][0],
        args[0][1],
    );
    const grown: TNativeFindingList = args[0][2].concat(found[0]);
    return [args[0][0], args[0][1], grown];
};

const fileBatch: TScopedRuleStep = (...f) => {
    const seeded: TPathFound<typeof f[0][1]> = [f[0][0], f[0][1], []];
    const folded: TPathFound<typeof f[0][1]> = projectFacts
        .reduce(foldFileFindings, seeded);
    return [folded[2], f[0][1]];
};

const graphBatch: TScopedRuleStep = (...f) => {
    const seeded: TPathFound<typeof f[0][1]> = [f[0][0], f[0][1], []];
    const folded: TPathFound<typeof f[0][1]> = projectFacts
        .reduce(foldGraphFindings, seeded);
    return [folded[2], f[0][1]];
};

const lineBatch: TScopedLineStep = (...f) => {
    const found: TIndentBatch<typeof f[0][1]> = lineArmFindings(
        f[0][0],
        f[0][1],
    );
    return found[0];
};

const drainList: TDrainStep = (...b) => b[0][0];

const prefixFindings: TNativeFindingList = files
    .map(prefixBatch)
    .flatMap(drainList);

const toBareFinding: TBareStep = (...f) =>
    [f[0][0], f[0][1], f[0][2], f[0][3]];

const toFindingLine: TFindingLineStep = (...b) => {
    const node: INativeNode = b[0][0];
    const home: ReturnType<INativeNode["getSourceFile"]> = node
        .getSourceFile();
    const rel: ReturnType<typeof relative> = relative(root, home.fileName);
    const start: ReturnType<INativeNode["getStart"]> = node.getStart();
    const at: ReturnType<
        INativeSourceFile["getLineAndCharacterOfPosition"]
    > = home.getLineAndCharacterOfPosition(start);
    const ln: ReturnType<TNativeNodeNumStep> = at.line + LINE_ORIGIN;
    return `${rel}:${ln} ${b[0][2]}
    rewrite: ${b[0][3]}`;
};

const toLineFindingLine: TLineRenderStep = (...b) =>
    `${b[0][0]}:${b[0][1]} ${b[0][3]}
    rewrite: ${b[0][4]}`;

const fragment: TNativeFindingList = files.map(fileBatch).flatMap(drainList);

const graphFragment: TNativeFindingList = files
    .map(graphBatch)
    .flatMap(drainList);

const lineFindings: TLineFindingList<string> = files.flatMap(lineBatch);

const allFindings: TNativeFindingList = fragment.concat(
    prefixFindings,
    graphFragment,
);

const isP4Finding: TFindingBoolStep = (...args) =>
    args[0][1] === "P4";

const isSuppressedP4: TFindingBoolStep = (...args) =>
    isP4Finding(args[0]) && anyProjectSuppresses(args[0][0]);

const anyProjectSuppresses: TNativeIsNodeStep = (...args) => {
    const probe: TProjectProbeStep = suppressibleFor(args[0]);
    return projects.some(probe);
};

const suppressibleFor: TSanctionedStage = (...args) =>
    (...held) => isSuppressibleNestedCall(held[0].checker, args[0]);

const isSanctionedNode: TNativeIsNodeStep = (...args) => {
    const probe: TProjectProbeStep = sanctionedFor(args[0]);
    return projects.some(probe);
};

const isSuppressedFinding: TFindingBoolStep = (...args) => {
    const sanctioned: ReturnType<TFindingBoolStep> = isSanctionedNode(
        args[0][0],
    );
    return sanctioned || isSuppressedP4(args[0]);
};

const sanctionedFor: TSanctionedStage = (...args) =>
    (...held) => isSanctionedEffect(held[0].checker, args[0]);

const isUnsanctionedFinding: TFindingBoolStep = (...args) =>
    !isSuppressedFinding(args[0]);

const keptFindings: TNativeFindingList = allFindings
    .filter(isUnsanctionedFinding);

const nodeLines: Array<string> = keptFindings
    .map(toBareFinding)
    .map(toFindingLine);

const positionalLines: Array<string> = lineFindings.map(toLineFindingLine);

const findingLines: Array<string> = nodeLines.concat(positionalLines);

const restrictedSyntax: TRestrictedSyntaxConfig = [
    "error",
    {
        selector: SET_TYPE_SELECTOR,
        message: BANNED_CONTAINER_TYPE_MESSAGE,
    },
    {
        selector: MAP_TYPE_SELECTOR,
        message: BANNED_CONTAINER_TYPE_MESSAGE,
    },
    {
        selector: RECORD_TYPE_SELECTOR,
        message: BANNED_RECORD_TYPE_MESSAGE,
    },
    {
        selector: SET_NEW_SELECTOR,
        message: BANNED_NEW_MESSAGE,
    },
    {
        selector: MAP_NEW_SELECTOR,
        message: BANNED_NEW_MESSAGE,
    },
    {
        selector: FOR_SELECTOR,
        message: BANNED_LOOP_MESSAGE,
    },
    {
        selector: FOR_IN_SELECTOR,
        message: BANNED_LOOP_MESSAGE,
    },
    {
        selector: FOR_OF_SELECTOR,
        message: BANNED_LOOP_MESSAGE,
    },
    {
        selector: WHILE_SELECTOR,
        message: BANNED_LOOP_MESSAGE,
    },
    {
        selector: DO_WHILE_SELECTOR,
        message: BANNED_LOOP_MESSAGE,
    },
    {
        selector: [
            BLOCK_VARIABLE_SELECTOR,
            VARIABLE_INIT_SELECTOR,
            OBJECT_EXPRESSION_SELECTOR,
        ].join(SELECTOR_SEPARATOR),
        message: LOCAL_STRUCT_MESSAGE,
    },
    {
        selector: [
            BLOCK_VARIABLE_SELECTOR,
            VARIABLE_INIT_SELECTOR,
            JSX_ELEMENT_SELECTOR,
        ].join(SELECTOR_SEPARATOR),
        message: LOCAL_JSX_MESSAGE,
    },
    {
        selector: [
            BLOCK_VARIABLE_SELECTOR,
            VARIABLE_INIT_SELECTOR,
            JSX_FRAGMENT_SELECTOR,
        ].join(SELECTOR_SEPARATOR),
        message: LOCAL_JSX_MESSAGE,
    },
];

const styleConfig: ILinterConfig = {
    files: ["**/*.ts", "**/*.tsx"],
    languageOptions: { parser: tseslint.parser },
    linterOptions: {
        noInlineConfig: true,
        reportUnusedDisableDirectives: "error",
    },
    plugins: {
        "@typescript-eslint": tseslint.plugin,
        "@stylistic": stylistic,
        "@eslint-community/eslint-comments": comments,
        "react-hooks": {
            meta: reactHooks.meta,
            rules: reactHooks.rules,
        },
    },
    rules: {
        ...reactHooks.configs.recommended.rules,
        complexity: ["error", 2],
        "no-restricted-syntax": restrictedSyntax,
        "react-hooks/exhaustive-deps": "off",
        "react-hooks/incompatible-library": "error",
        "react-hooks/unsupported-syntax": "error",
        "@stylistic/max-len": ["error", { code: 80 }],
        "@stylistic/indent": ["error", 4],
        "@typescript-eslint/explicit-function-return-type": "error",
        "@typescript-eslint/typedef": ["error", { variableDeclaration: true }],
        "@typescript-eslint/no-unused-vars": "error",
        "@typescript-eslint/array-type": ["error", { default: "generic" }],
        "@typescript-eslint/ban-ts-comment": [
            "error",
            { "ts-expect-error": true, "ts-ignore": true, "ts-nocheck": true },
        ],
        "@eslint-community/eslint-comments/no-use": ["error", { allow: [] }],
        "@typescript-eslint/naming-convention": [
            "error",
            { selector: "interface", format: ["PascalCase"], prefix: ["I"] },
            { selector: "typeAlias", format: ["PascalCase"], prefix: ["T"] },
        ],
    },
};

const ignoreConfig: IGlobalIgnores = {
    ignores: [REFERENCES_IGNORE, NESTED_REFERENCES_IGNORE],
};

const eslint: IESLint = new ESLint({
    cwd: root,
    overrideConfigFile: true,
    overrideConfig: [ignoreConfig, styleConfig],
});

const results: Array<ILintResult> = await eslint.lintFiles(scopes);

const toResultScoped: TResultScopeStep = (...r) =>
    [r[0], relative(root, r[0].filePath)];

const toFoldPairs: TFoldPairStep = (...r) =>
    foldMessages(r[0][0].messages, r[0][1])[0];

const toStyleLine: TStyleLineStep = (...p) =>
    `${p[0][1]}:${p[0][0].line} ${p[0][0].message}`;

const stylePairs: Array<TMsgPair<string>> = results
    .map(toResultScoped)
    .flatMap(toFoldPairs);

const isReturnTypeMsg: TMsgBoolStep = (...args) =>
    args[0].ruleId === "@typescript-eslint/explicit-function-return-type";

const isArrayTypeMsg: TMsgBoolStep = (...args) =>
    args[0].ruleId === "@typescript-eslint/array-type";

const suggestsReadonlyArray: TMsgBoolStep = (...args) =>
    isArrayTypeMsg(args[0]) &&
    args[0].message.includes(READONLY_ARRAY_SUGGESTION);

const nodeOnLine: TNativeKindStage = (...args) =>
    (...inner) => lineOfNode(inner[0]) === args[0];

const lineOfNode: TNativeNodeNumStep = (...args) => {
    const home: ReturnType<INativeNode["getSourceFile"]> = args[0]
        .getSourceFile();
    const start: ReturnType<INativeNode["getStart"]> = args[0].getStart();
    const at: ReturnType<
        INativeSourceFile["getLineAndCharacterOfPosition"]
    > = home.getLineAndCharacterOfPosition(start);
    return at.line + LINE_ORIGIN;
};

const pairHitsFile: TPairFileStep = (...args) =>
    (...inner) => {
        const atLine: TNativeIsNodeStep = nodeOnLine(args[0][0].line);
        const bag: Array<INativeNode> = nodesUnder(inner[0][0])[0];
        const hits: Array<INativeNode> = bag
            .filter(isSanctionedNode)
            .filter(atLine);
        return inner[0][1] === args[0][1] && hits.length > 0;
    };

const isKeptReturnTypePair: TPairBoolStep = (...args) => {
    const probe: TInScopeStep = pairHitsFile(args[0]);
    return !isReturnTypeMsg(args[0][0]) || !files.some(probe);
};

const isKeptPair: TPairBoolStep = (...args) =>
    isKeptReturnTypePair(args[0]) && !suggestsReadonlyArray(args[0][0]);

const styleLines: Array<string> = stylePairs
    .filter(isKeptPair)
    .map(toStyleLine);

const lines: Array<string> = findingLines.concat(styleLines);

const summary: TSummary = `${String(lines.length)} finding(s)\n`;

const body: TReport = lines.length === 0
    ? "lint: no findings\n"
    : `${lines.join("\n")}\n${summary}`;

process.stdout.write(body);

const code: TExitCode = lines.length === 0 ? 0 : 1;

process.exit(code);
