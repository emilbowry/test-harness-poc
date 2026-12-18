```ts
import type { TSESTree } from "@typescript-eslint/utils";

import { AST_NODE_TYPES, ESLintUtils } from "@typescript-eslint/utils";

const MSG: string = "Types {{names}} are " + "structurally identical.";

const DESC: string =
    "Disallow multiple type " +
    "aliases with identical " +
    "structure across the project.";

type TMaybeAnn = TSESTree.TSTypeAnnotation | undefined;

type TAnnotationToString = (ann: TMaybeAnn, fallback: string) => string;

const annotationToString: TAnnotationToString = (ann, fallback) =>
    ann ? canonical(ann.typeAnnotation) : fallback;

type TReturnTypeToString = (ret: TMaybeAnn) => string;

const returnTypeToString: TReturnTypeToString = (ret) =>
    annotationToString(ret, "void");

type TParamsToString = (params: Array<TSESTree.Parameter>) => string;

const paramsToString: TParamsToString = (params) =>
    params.map(canonicalParam).join(",");

type TKeyName = (key: TSESTree.PropertyName) => string;

const keyName: TKeyName = (key) =>
    key.type === AST_NODE_TYPES.Identifier
        ? key.name
        : key.type === AST_NODE_TYPES.Literal
          ? String(key.value)
          : key.type;

type THandleIdentifierParam = (param: TSESTree.Identifier) => string;

const handleIdentifierParam: THandleIdentifierParam = (param) =>
    annotationToString(param.typeAnnotation, "any");

type THandleRestParam = (param: TSESTree.RestElement) => string;

const handleRestParam: THandleRestParam = (param) =>
    "..." + annotationToString(param.typeAnnotation, "any");

type TCanonicalParam = (param: TSESTree.Parameter) => string;

const canonicalParam: TCanonicalParam = (param) =>
    param.type === AST_NODE_TYPES.Identifier
        ? handleIdentifierParam(param)
        : param.type === AST_NODE_TYPES.RestElement
          ? handleRestParam(param)
          : param.type;

type TPropertyCanonical = `${string}${string}`;

type THandleProperty = (
    member: TSESTree.TSPropertySignature,
) => TPropertyCanonical;

const handlePropertySignature: THandleProperty = (member) => {
    const key: string = keyName(member.key);
    const opt: string = member.optional ? "?" : "";
    const ann: string = annotationToString(member.typeAnnotation, "");
    const sep: string = ann ? ":" : "";
    return key + opt + sep + ann;
};

type TCallCanonical = `(${string}):${string}`;

type THandleCallSig = (
    member: TSESTree.TSCallSignatureDeclaration,
) => TCallCanonical;

const handleCallSignature: THandleCallSig = (member) => {
    const params: string = paramsToString(member.params);
    const ret: string = returnTypeToString(member.returnType);
    return "(" + params + "):" + ret;
};

type TIndexParam = TSESTree.TSIndexSignature["parameters"][0];

type THandleIndexParam = (param: TIndexParam) => string;

const handleIndexParam: THandleIndexParam = (param) =>
    param.type === AST_NODE_TYPES.Identifier
        ? annotationToString(param.typeAnnotation, "any")
        : "any";

type TIndexCanonical = `[${string}]:${string}`;

type THandleIndexSig = (member: TSESTree.TSIndexSignature) => TIndexCanonical;

const handleIndexSignature: THandleIndexSig = (member) => {
    const params: string = member.parameters.map(handleIndexParam).join(",");
    const val: string = annotationToString(member.typeAnnotation, "any");
    return "[" + params + "]:" + val;
};

type TMethodCanonical = `${string}(${string}):${string}`;

type THandleMethodSig = (
    member: TSESTree.TSMethodSignature,
) => TMethodCanonical;

const handleMethodSignature: THandleMethodSig = (member) => {
    const key: string = keyName(member.key);
    const params: string = paramsToString(member.params);
    const ret: string = returnTypeToString(member.returnType);
    return key + "(" + params + "):" + ret;
};

type TConstructCanonical = `new(${string}):${string}`;

type THandleConstructSig = (
    member: TSESTree.TSConstructSignatureDeclaration,
) => TConstructCanonical;

const handleConstructSignature: THandleConstructSig = (member) => {
    const params: string = paramsToString(member.params);
    const ret: string = returnTypeToString(member.returnType);
    return "new(" + params + "):" + ret;
};

type TMemberCanonical =
    | TPropertyCanonical
    | TCallCanonical
    | TIndexCanonical
    | TMethodCanonical
    | TConstructCanonical;

type TCanonicalMember = (member: TSESTree.TypeElement) => TMemberCanonical;

type TMemberKey =
    | AST_NODE_TYPES.TSPropertySignature
    | AST_NODE_TYPES.TSCallSignatureDeclaration
    | AST_NODE_TYPES.TSIndexSignature
    | AST_NODE_TYPES.TSMethodSignature;

type TMemberCanonicalFor = {
    [AST_NODE_TYPES.TSPropertySignature]: TPropertyCanonical;
    [AST_NODE_TYPES.TSCallSignatureDeclaration]: TCallCanonical;
    [AST_NODE_TYPES.TSIndexSignature]: TIndexCanonical;
    [AST_NODE_TYPES.TSMethodSignature]: TMethodCanonical;
};

type TMemberRecord = {
    [K in TMemberKey]: (member: TSESTree.TypeElement) => TMemberCanonicalFor[K];
};

const MEMBER_RECORD: TMemberRecord = {
    [AST_NODE_TYPES.TSPropertySignature]: handlePropertySignature,
    [AST_NODE_TYPES.TSCallSignatureDeclaration]: handleCallSignature,
    [AST_NODE_TYPES.TSIndexSignature]: handleIndexSignature,
    [AST_NODE_TYPES.TSMethodSignature]: handleMethodSignature,
};

const canonicalMember: TCanonicalMember = (member) =>
    member.type in MEMBER_RECORD
        ? MEMBER_RECORD[member.type as TMemberKey](member)
        : handleConstructSignature(member);

type TKeywordKey =
    | AST_NODE_TYPES.TSAnyKeyword
    | AST_NODE_TYPES.TSBigIntKeyword
    | AST_NODE_TYPES.TSBooleanKeyword
    | AST_NODE_TYPES.TSNeverKeyword
    | AST_NODE_TYPES.TSNullKeyword
    | AST_NODE_TYPES.TSNumberKeyword
    | AST_NODE_TYPES.TSObjectKeyword
    | AST_NODE_TYPES.TSStringKeyword
    | AST_NODE_TYPES.TSSymbolKeyword
    | AST_NODE_TYPES.TSUndefinedKeyword
    | AST_NODE_TYPES.TSUnknownKeyword
    | AST_NODE_TYPES.TSVoidKeyword;

type TKeywordCanonical =
    | "any"
    | "bigint"
    | "boolean"
    | "never"
    | "null"
    | "number"
    | "object"
    | "string"
    | "symbol"
    | "undefined"
    | "unknown"
    | "void";

type TKeywordCanonicalFor = {
    [AST_NODE_TYPES.TSAnyKeyword]: "any";
    [AST_NODE_TYPES.TSBigIntKeyword]: "bigint";
    [AST_NODE_TYPES.TSBooleanKeyword]: "boolean";
    [AST_NODE_TYPES.TSNeverKeyword]: "never";
    [AST_NODE_TYPES.TSNullKeyword]: "null";
    [AST_NODE_TYPES.TSNumberKeyword]: "number";
    [AST_NODE_TYPES.TSObjectKeyword]: "object";
    [AST_NODE_TYPES.TSStringKeyword]: "string";
    [AST_NODE_TYPES.TSSymbolKeyword]: "symbol";
    [AST_NODE_TYPES.TSUndefinedKeyword]: "undefined";
    [AST_NODE_TYPES.TSUnknownKeyword]: "unknown";
    [AST_NODE_TYPES.TSVoidKeyword]: "void";
};

type TKeywordRecord = {
    [K in TKeywordKey]: TKeywordCanonicalFor[K];
};

const KEYWORD_RECORD: TKeywordRecord = {
    [AST_NODE_TYPES.TSAnyKeyword]: "any",
    [AST_NODE_TYPES.TSBigIntKeyword]: "bigint",
    [AST_NODE_TYPES.TSBooleanKeyword]: "boolean",
    [AST_NODE_TYPES.TSNeverKeyword]: "never",
    [AST_NODE_TYPES.TSNullKeyword]: "null",
    [AST_NODE_TYPES.TSNumberKeyword]: "number",
    [AST_NODE_TYPES.TSObjectKeyword]: "object",
    [AST_NODE_TYPES.TSStringKeyword]: "string",
    [AST_NODE_TYPES.TSSymbolKeyword]: "symbol",
    [AST_NODE_TYPES.TSUndefinedKeyword]: "undefined",
    [AST_NODE_TYPES.TSUnknownKeyword]: "unknown",
    [AST_NODE_TYPES.TSVoidKeyword]: "void",
};

type TTypeLiteralCanonical = `{${string}}`;

type THandleTypeLiteral = (
    node: TSESTree.TSTypeLiteral,
) => TTypeLiteralCanonical;

const handleTypeLiteral: THandleTypeLiteral = (node) => {
    const members: string = node.members.map(canonicalMember).join(";");
    return "{" + members + "}";
};

type TUnionCanonical = `${string}|${string}`;

type THandleUnion = (node: TSESTree.TSUnionType) => TUnionCanonical;

const handleUnionType: THandleUnion = (node) =>
    node.types.map(canonical).join("|");

type TIntersectionCanonical = `${string}&${string}`;

type THandleIntersection = (
    node: TSESTree.TSIntersectionType,
) => TIntersectionCanonical;

const handleIntersectionType: THandleIntersection = (node) =>
    node.types.map(canonical).join("&");

type TTypeName = TSESTree.TSTypeReference["typeName"];

type TTypeNameToString = (typeName: TTypeName) => string;

type TQualifiedToString = (node: TSESTree.TSQualifiedName) => string;

const qualifiedToString: TQualifiedToString = (node) =>
    node.left.type === AST_NODE_TYPES.Identifier
        ? node.left.name + "." + node.right.name
        : node.type;

const typeNameToString: TTypeNameToString = (typeName) =>
    typeName.type === AST_NODE_TYPES.Identifier
        ? typeName.name
        : typeName.type === AST_NODE_TYPES.TSQualifiedName
          ? qualifiedToString(typeName)
          : typeName.type;

type TTypeRefCanonical = string;

type THandleTypeRef = (node: TSESTree.TSTypeReference) => TTypeRefCanonical;

const handleTypeReference: THandleTypeRef = (node) => {
    const name: string = typeNameToString(node.typeName);
    const args: string =
        node.typeArguments && node.typeArguments.params.length > 0
            ? node.typeArguments.params.map(canonical).join(",")
            : "";
    return args ? name + "<" + args + ">" : name;
};

type TFunctionCanonical = `(${string})=>${string}`;

type THandleFnType = (node: TSESTree.TSFunctionType) => TFunctionCanonical;

const handleFunctionType: THandleFnType = (node) => {
    const params: string = paramsToString(node.params);
    const ret: string = returnTypeToString(node.returnType);
    return "(" + params + ")=>" + ret;
};

type TArrayCanonical = `${string}[]`;

type THandleArrayType = (node: TSESTree.TSArrayType) => TArrayCanonical;

const handleArrayType: THandleArrayType = (node) =>
    canonical(node.elementType) + "[]";

type TTypeOpCanonical = `${string} ${string}`;

type THandleTypeOp = (node: TSESTree.TSTypeOperator) => TTypeOpCanonical;

const handleTypeOperator: THandleTypeOp = (node) =>
    node.typeAnnotation
        ? node.operator + " " + canonical(node.typeAnnotation)
        : node.operator;

type TLiteralNode = TSESTree.TSLiteralType["literal"];

type TUnaryArgValue = (arg: TSESTree.Expression) => string;

const unaryArgValue: TUnaryArgValue = (arg) =>
    arg.type === AST_NODE_TYPES.Literal ? String(arg.value) : "unknown";

type THandleLiteralValue = (literal: TLiteralNode) => string;

const handleLiteralValue: THandleLiteralValue = (literal) =>
    literal.type === AST_NODE_TYPES.Literal
        ? String(literal.value)
        : literal.type === AST_NODE_TYPES.UnaryExpression
          ? literal.operator + unaryArgValue(literal.argument)
          : "template";

type TLiteralCanonical = string;

type THandleLiteralType = (node: TSESTree.TSLiteralType) => TLiteralCanonical;

const handleLiteralType: THandleLiteralType = (node) =>
    handleLiteralValue(node.literal);

type TTupleCanonical = `[${string}]`;

type THandleTupleType = (node: TSESTree.TSTupleType) => TTupleCanonical;

const handleTupleType: THandleTupleType = (node) => {
    const elems: string = node.elementTypes.map(canonical).join(",");
    return "[" + elems + "]";
};

type TIndexAccessCanonical = `${string}[${string}]`;

type THandleIndexAccess = (
    node: TSESTree.TSIndexedAccessType,
) => TIndexAccessCanonical;

const handleIndexedAccessType: THandleIndexAccess = (node) =>
    canonical(node.objectType) + "[" + canonical(node.indexType) + "]";

type TTypeQueryCanonical = `typeof ${string}`;

type THandleTypeQuery = (node: TSESTree.TSTypeQuery) => TTypeQueryCanonical;

const handleTypeQuery: THandleTypeQuery = (node) => {
    const name: string =
        node.exprName.type === AST_NODE_TYPES.Identifier
            ? node.exprName.name
            : node.exprName.type;
    return "typeof " + name;
};

type TConditionalCanonical = `${string} extends ${string}?${string}:${string}`;

type THandleConditional = (
    node: TSESTree.TSConditionalType,
) => TConditionalCanonical;

const handleConditionalType: THandleConditional = (node) =>
    canonical(node.checkType) +
    " extends " +
    canonical(node.extendsType) +
    "?" +
    canonical(node.trueType) +
    ":" +
    canonical(node.falseType);

type TMappedCanonical = `{[${string} in ${string}]:${string}}`;

type THandleMapped = (node: TSESTree.TSMappedType) => TMappedCanonical;

const handleMappedType: THandleMapped = (node) => {
    const paramName: string = node.key.name;
    const constraint: string = canonical(node.constraint);
    const val: string = node.typeAnnotation
        ? canonical(node.typeAnnotation)
        : "any";
    return "{[" + paramName + " in " + constraint + "]:" + val + "}";
};

type TInferCanonical = `infer ${string}`;

type THandleInfer = (node: TSESTree.TSInferType) => TInferCanonical;

const handleInferType: THandleInfer = (node) =>
    "infer " + node.typeParameter.name.name;

type TDispatchKey =
    | AST_NODE_TYPES.TSTypeLiteral
    | AST_NODE_TYPES.TSUnionType
    | AST_NODE_TYPES.TSIntersectionType
    | AST_NODE_TYPES.TSTypeReference
    | AST_NODE_TYPES.TSFunctionType
    | AST_NODE_TYPES.TSArrayType
    | AST_NODE_TYPES.TSTypeOperator
    | AST_NODE_TYPES.TSLiteralType
    | AST_NODE_TYPES.TSTupleType
    | AST_NODE_TYPES.TSIndexedAccessType
    | AST_NODE_TYPES.TSTypeQuery
    | AST_NODE_TYPES.TSConditionalType
    | AST_NODE_TYPES.TSMappedType
    | AST_NODE_TYPES.TSInferType;

type TDispatchCanonicalFor = {
    [AST_NODE_TYPES.TSTypeLiteral]: TTypeLiteralCanonical;
    [AST_NODE_TYPES.TSUnionType]: TUnionCanonical;
    [AST_NODE_TYPES.TSIntersectionType]: TIntersectionCanonical;
    [AST_NODE_TYPES.TSTypeReference]: TTypeRefCanonical;
    [AST_NODE_TYPES.TSFunctionType]: TFunctionCanonical;
    [AST_NODE_TYPES.TSArrayType]: TArrayCanonical;
    [AST_NODE_TYPES.TSTypeOperator]: TTypeOpCanonical;
    [AST_NODE_TYPES.TSLiteralType]: TLiteralCanonical;
    [AST_NODE_TYPES.TSTupleType]: TTupleCanonical;
    [AST_NODE_TYPES.TSIndexedAccessType]: TIndexAccessCanonical;
    [AST_NODE_TYPES.TSTypeQuery]: TTypeQueryCanonical;
    [AST_NODE_TYPES.TSConditionalType]: TConditionalCanonical;
    [AST_NODE_TYPES.TSMappedType]: TMappedCanonical;
    [AST_NODE_TYPES.TSInferType]: TInferCanonical;
};

type TDispatchCanonical = TDispatchCanonicalFor[TDispatchKey];

type TDispatchRecord = {
    [K in TDispatchKey]: (node: TSESTree.TypeNode) => TDispatchCanonicalFor[K];
};

const DISPATCH: TDispatchRecord = {
    [AST_NODE_TYPES.TSTypeLiteral]: handleTypeLiteral,
    [AST_NODE_TYPES.TSUnionType]: handleUnionType,
    [AST_NODE_TYPES.TSIntersectionType]: handleIntersectionType,
    [AST_NODE_TYPES.TSTypeReference]: handleTypeReference,
    [AST_NODE_TYPES.TSFunctionType]: handleFunctionType,
    [AST_NODE_TYPES.TSArrayType]: handleArrayType,
    [AST_NODE_TYPES.TSTypeOperator]: handleTypeOperator,
    [AST_NODE_TYPES.TSLiteralType]: handleLiteralType,
    [AST_NODE_TYPES.TSTupleType]: handleTupleType,
    [AST_NODE_TYPES.TSIndexedAccessType]: handleIndexedAccessType,
    [AST_NODE_TYPES.TSTypeQuery]: handleTypeQuery,
    [AST_NODE_TYPES.TSConditionalType]: handleConditionalType,
    [AST_NODE_TYPES.TSMappedType]: handleMappedType,
    [AST_NODE_TYPES.TSInferType]: handleInferType,
};

type TCanonicalResult = TDispatchCanonical | TKeywordCanonical | string;

type TCanonical = (node: TSESTree.TypeNode) => TCanonicalResult;

const dispatchNode: TCanonical = (node) =>
    node.type in DISPATCH
        ? DISPATCH[node.type as TDispatchKey](node)
        : node.type;

const canonical: TCanonical = (node) =>
    node.type in KEYWORD_RECORD
        ? KEYWORD_RECORD[node.type as TKeywordKey]
        : dispatchNode(node);

type TEntry = [string, string, TSESTree.TSTypeAliasDeclaration];

type TRule = ESLintUtils.RuleModule<"duplicateStructure">;

type TContext = Parameters<TRule["create"]>[0];

type TSeenRecord = Record<string, Array<TEntry>>;

const seen: TSeenRecord = {};

type TFormatEntry = (entry: TEntry) => string;

const formatEntry: TFormatEntry = (entry) => entry[1] + " (" + entry[0] + ")";

type TFormatNames = (entries: Array<TEntry>) => string;

const formatNames: TFormatNames = (entries) =>
    entries.map(formatEntry).join(", ");

type TReportEntry = (
    context: TContext,
    file: string,
    entry: TEntry,
    names: string,
) => void;

const reportEntry: TReportEntry = (context, file, entry, names) => {
    if (entry[0] === file) {
        context.report({
            data: { names },
            messageId: "duplicateStructure",
            node: entry[2],
        });
    }
};

type TReportDuplicates = (context: TContext, file: string) => void;

const reportDuplicates: TReportDuplicates = (context, file) => {
    for (const entries of Object.values(seen)) {
        if (entries.length < 2) {
            continue;
        }
        const names: string = formatNames(entries);
        for (const entry of entries) {
            reportEntry(context, file, entry, names);
        }
    }
};

type TMaybeEntries = Array<TEntry> | undefined;

type TRecordAlias = (
    file: string,
    node: TSESTree.TSTypeAliasDeclaration,
) => void;

const recordAlias: TRecordAlias = (file, node) => {
    const key: string = canonical(node.typeAnnotation);
    const name: string = node.id.name;
    const newEntry: TEntry = [file, name, node];
    const existing: TMaybeEntries = seen[key];
    if (existing) {
        existing.push(newEntry);
    } else {
        seen[key] = [newEntry];
    }
};

type TEntryPredicate = (e: TEntry) => boolean;

type TMakeFileFilter = (file: string) => TEntryPredicate;

const makeFileFilter: TMakeFileFilter = (file) =>
    (
        () => (e: TEntry) =>
            e[0] !== file
    )();

type TClearFile = (file: string) => void;

const clearFile: TClearFile = (file) => {
    const keep: TEntryPredicate = makeFileFilter(file);
    for (const key of Object.keys(seen)) {
        const entries: Array<TEntry> = seen[key];
        const kept: Array<TEntry> = entries.filter(keep);
        if (kept.length === 0) {
            delete seen[key];
        } else {
            seen[key] = kept;
        }
    }
};

type TExitHandler = () => void;

type TMakeExitHandler = (context: TContext, file: string) => TExitHandler;

const makeExitHandler: TMakeExitHandler = (context, file) =>
    (
        () => () =>
            reportDuplicates(context, file)
    )();

type TAliasHandler = (node: TSESTree.TSTypeAliasDeclaration) => void;

type TMakeAliasHandler = (file: string) => TAliasHandler;

const makeAliasHandler: TMakeAliasHandler = (file) =>
    (
        () => (node: TSESTree.TSTypeAliasDeclaration) =>
            recordAlias(file, node)
    )();

type TCreate = TRule["create"];

const create: TCreate = (context) => {
    const file: string = context.filename;
    clearFile(file);
    const exitHandler: TExitHandler = makeExitHandler(context, file);
    const aliasHandler: TAliasHandler = makeAliasHandler(file);
    return {
        "Program:exit": exitHandler,
        TSTypeAliasDeclaration: aliasHandler,
    };
};

type TMeta = TRule["meta"];

const meta: TMeta = {
    docs: { description: DESC },
    messages: { duplicateStructure: MSG },
    schema: [],
    type: "suggestion",
};

const rule: TRule = ESLintUtils.RuleCreator.withoutDocs({
    create,
    meta,
});

export default rule;
```
