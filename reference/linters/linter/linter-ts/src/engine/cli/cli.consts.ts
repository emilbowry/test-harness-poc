import type {
    TBannedContainerTypeMessage,
    TBannedLoopMessage,
    TBannedNewMessage,
    TBannedRecordTypeMessage,
    TBlockVariableSelector,
    TDoWhileSelector,
    TSeedScope,
    TForInSelector,
    TForOfSelector,
    TForSelector,
    TJsxElementSelector,
    TJsxFragmentSelector,
    TLocalJsxMessage,
    TLocalStructMessage,
    TMapNewSelector,
    TMapTypeSelector,
    TNestedReferencesIgnore,
    TObjectExpressionSelector,
    TReadonlyArraySuggestion,
    TRecordTypeSelector,
    TReferencesIgnore,
    TSelectorSeparator,
    TSetNewSelector,
    TSetTypeSelector,
    TVariableInitSelector,
    TWhileSelector,
} from "./cli.types.ts";

const BANNED_CONTAINER_TYPE_MESSAGE: TBannedContainerTypeMessage =
    "banned container or readonly type vocabulary";

const BANNED_RECORD_TYPE_MESSAGE: TBannedRecordTypeMessage =
    `banned record type vocabulary; use an interface ${
        "for external API shapes or a dependent finite Pi type"
    }: ${"{[k in T]: V<k>}"} or ${"{[k in T as R<k>]: V<k>}"}`;

const BANNED_NEW_MESSAGE: TBannedNewMessage = "banned container constructor";

const BANNED_LOOP_MESSAGE: TBannedLoopMessage =
    "banned loop statement; fold or map a named step instead";

const FOR_SELECTOR: TForSelector = "ForStatement";

const FOR_IN_SELECTOR: TForInSelector = "ForInStatement";

const FOR_OF_SELECTOR: TForOfSelector = "ForOfStatement";

const WHILE_SELECTOR: TWhileSelector = "WhileStatement";

const DO_WHILE_SELECTOR: TDoWhileSelector = "DoWhileStatement";

const SEED_SCOPE: TSeedScope = ".";

const LOCAL_STRUCT_MESSAGE: TLocalStructMessage =
    "Object terms must be module-level factories.";

const LOCAL_JSX_MESSAGE: TLocalJsxMessage =
    "JSX terms must be module-level components.";

const SET_TYPE_SELECTOR: TSetTypeSelector =
    "TSTypeReference[typeName.name='Set']";

const MAP_TYPE_SELECTOR: TMapTypeSelector =
    "TSTypeReference[typeName.name='Map']";

const RECORD_TYPE_SELECTOR: TRecordTypeSelector =
    "TSTypeReference[typeName.name='Record']";

const SET_NEW_SELECTOR: TSetNewSelector =
    "NewExpression[callee.name='Set']";

const MAP_NEW_SELECTOR: TMapNewSelector =
    "NewExpression[callee.name='Map']";

const BLOCK_VARIABLE_SELECTOR: TBlockVariableSelector =
    "BlockStatement VariableDeclaration >";

const VARIABLE_INIT_SELECTOR: TVariableInitSelector =
    "VariableDeclarator >";

const OBJECT_EXPRESSION_SELECTOR: TObjectExpressionSelector =
    "ObjectExpression:has(Property)";

const JSX_ELEMENT_SELECTOR: TJsxElementSelector = "JSXElement";

const JSX_FRAGMENT_SELECTOR: TJsxFragmentSelector = "JSXFragment";

const SELECTOR_SEPARATOR: TSelectorSeparator = " ";

const READONLY_ARRAY_SUGGESTION: TReadonlyArraySuggestion = "ReadonlyArray<";

const REFERENCES_IGNORE: TReferencesIgnore = "references/**";

const NESTED_REFERENCES_IGNORE: TNestedReferencesIgnore = "**/references/**";

export {
    BANNED_LOOP_MESSAGE,
    BANNED_NEW_MESSAGE,
    BANNED_CONTAINER_TYPE_MESSAGE,
    BANNED_RECORD_TYPE_MESSAGE,
    BLOCK_VARIABLE_SELECTOR,
    DO_WHILE_SELECTOR,
    SEED_SCOPE,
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
    SELECTOR_SEPARATOR,
    SET_NEW_SELECTOR,
    SET_TYPE_SELECTOR,
    VARIABLE_INIT_SELECTOR,
    WHILE_SELECTOR,
};
