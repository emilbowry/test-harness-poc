import { defineConfig } from "eslint/config";
import eslint from "@eslint/js";
import tseslint from "typescript-eslint";

import eslintComments from "@eslint-community/eslint-plugin-eslint-comments";
import functional from "eslint-plugin-functional";
import noDirectTypeAlias from "./lints/type-based/no-direct-type-alias";
import noSingleFieldType from "./lints/type-based/no-single-field-type";
import validContainerType from "./lints/type-based/valid-container-type";
import maxTypeNesting from "./lints/type-based/max-type-nesting";
import typesInTypeFiles from "./lints/general/types-in-type-files";
import noNestedFunction from "./lints/general/no-nested-function";
import requireRestParamsTuple from "./lints/general/require-rest-params-tuple";
import cardinalityIsoTypeFamilies from "./lints/type-based/cardinality-iso-type-families";
import finiteDomainReturnWidening from "./lints/type-based/finite-domain-return-widening";
import fibreCoherence from "./lints/type-based/fibre-coherence";
import restrictReturnCount from "./lints/general/restrict-return-count";
import maxTotalDepth from "./lints/general/max-total-depth";
import noIsomorphicTypes from "./lints/type-based/no-isomorphic-types";
import constructiveElimination from "./lints/type-based/constructive-elimination";
import definedLiterals from "./lints/general/defined-literals";

export default defineConfig(
    {
        ignores: [
            "dist/",
            "vite.config.ts",
            "eslint.config.ts",
            "wf.ts",
            "src/tr.ts",
        ],
    },

    eslint.configs.recommended,
    ...tseslint.configs.strictTypeChecked,

    {
        languageOptions: {
            parserOptions: {
                projectService: true,
                tsconfigRootDir: import.meta.dirname,
            },
        },
        plugins: {
            "eslint-comments": eslintComments,
            functional: functional,
            local: {
                rules: {
                    "no-direct-type-alias": noDirectTypeAlias,
                    "no-single-field-type": noSingleFieldType,
                    "valid-container-type": validContainerType,
                    "max-type-nesting": maxTypeNesting,
                    "types-in-type-files": typesInTypeFiles,
                    "no-nested-function": noNestedFunction,
                    "require-rest-params-tuple": requireRestParamsTuple,
                    "cardinality-iso-type-families": cardinalityIsoTypeFamilies,
                    "finite-domain-return-widening": finiteDomainReturnWidening,
                    "fibre-coherence": fibreCoherence,
                    "restrict-return-count": restrictReturnCount,
                    "max-total-depth": maxTotalDepth,
                    "no-isomorphic-types": noIsomorphicTypes,
                    "constructive-elimination": constructiveElimination,
                    "defined-literals": definedLiterals,
                },
            },
        },
        rules: {
            "@typescript-eslint/ban-ts-comment": "error",
            "@typescript-eslint/consistent-generic-constructors": [
                "error",
                "type-annotation",
            ],
            "@typescript-eslint/prefer-function-type": "error",

            "@typescript-eslint/array-type": [
                "error",
                {
                    default: "generic",
                },
            ],

            "@typescript-eslint/ban-tslint-comment": "error",
            "@typescript-eslint/consistent-type-assertions": [
                "error",
                {
                    assertionStyle: "as",
                    objectLiteralTypeAssertions: "never",
                },
            ],
            "@typescript-eslint/consistent-type-imports": [
                "error",
                {
                    prefer: "type-imports",
                },
            ],
            // "max-params": "off",
            // "@typescript-eslint/max-params": [
            //   "error",
            //   {
            //     "countVoidThis": false,
            //     "max": 1
            //   }
            // ],

            "@typescript-eslint/naming-convention": [
                "error",
                {
                    selector: "typeParameter",
                    format: ["PascalCase"],
                    prefix: ["T"],
                },
            ],
            "@typescript-eslint/no-deprecated": "error",

            "@typescript-eslint/no-duplicate-type-constituents": "error",
            "@typescript-eslint/method-signature-style": ["error", "property"],
            "@typescript-eslint/explicit-function-return-type": "error",
            "@typescript-eslint/consistent-type-exports": "error",
            "@typescript-eslint/consistent-type-definitions": ["error", "type"],
            "eslint-comments/no-use": ["error", { allow: [] }],
            "arrow-body-style": ["error", "as-needed"],

            "@typescript-eslint/no-explicit-any": [
                "error",
                {
                    ignoreRestArgs: true,
                },
            ],
            "@typescript-eslint/no-redundant-type-constituents": "error",

            indent: ["error", 4],

            "@typescript-eslint/no-unnecessary-condition": "error",

            "max-len": [
                "error",
                {
                    code: 80,
                    ignoreUrls: true,
                    ignoreStrings: false,
                    ignoreTemplateLiterals: false,
                    ignoreRegExpLiterals: false,
                },
            ],
            "max-lines-per-function": [
                "error",
                {
                    max: 40,
                    skipBlankLines: false,
                    skipComments: false,
                },
            ],
            complexity: ["error", 5],
            "@typescript-eslint/typedef": [
                "error",
                {
                    variableDeclaration: true,
                },
            ],
            "func-style": ["error", "expression"],
            "prefer-arrow-callback": "error",

            "@typescript-eslint/no-unsafe-type-assertion": "error",
            "no-warning-comments": [
                "error",
                {
                    terms: ["prettier-ignore"],
                    location: "anywhere",
                },
            ],
            "no-restricted-syntax": [
                "error",
                {
                    selector: "TSTypePredicate",
                    message: "Type predicates (is) " + "are not allowed.",
                },
                {
                    selector: "TSTypeReference" + '[typeName.name="Partial"]',
                    message: "Partial<T> is banned. " + "Use total types.",
                },
                {
                    selector: "TSPropertySignature" + "[optional=true]",
                    message:
                        "Optional fields are " +
                        "banned. Use total types " +
                        "with explicit unions.",
                },
                // {
                //     selector: "ThrowStatement",
                //     message: "throw is banned. " + "Use Result types.", // Let notimplemented be an exception
                // },
                {
                    selector: "TryStatement",
                    message: "try/catch is banned. " + "Use Result types.",
                },
                {
                    selector: "ExportNamedDeclaration" + "[declaration]",
                    message:
                        "Inline exports are " +
                        "banned. Use grouped " +
                        "export { ... } or " +
                        "export type { ... }.",
                },
                {
                    selector: "SwitchStatement",
                    message:
                        "switch is banned. " +
                        "Use try-dispatch or " +
                        "Record dispatch.",
                },
                {
                    selector: "TSTypeReference" + '[typeName.name="Map"]',
                    message:
                        "Map is banned. Use " +
                        "Record<T, V<T>> with " +
                        "proven domain or " +
                        "try-dispatch for " +
                        "partial lookups.",
                },
                {
                    selector:
                        "CallExpression" +
                        "[callee.property" +
                        ".name='bind']",
                    message:
                        "bind is banned. " +
                        "Use closures for " +
                        "partial application.",
                },
                {
                    selector:
                        "TSNamedTupleMember",
                    message:
                        "Named tuple members" +
                        " are banned. Use " +
                        "positional tuples.",
                },
            ],
            "@typescript-eslint/no-confusing-void-expression": [
                "error",
                {
                    ignoreArrowShorthand: true,
                },
            ],
            "id-length": [
                "error",
                {
                    min: 3,
                    exceptions: [
                        "id",
                        "i",
                        "j",
                        "k",
                        "x",
                        "y",
                        "z",
                        "_",
                        "fs",
                        "db",
                        "ui",
                        "el",
                        "e",
                    ],
                    properties: "never",
                },
            ],
            "local/no-direct-type-alias": "error",
            "local/no-single-field-type": "error",
            "local/valid-container-type": "error",
            "local/max-type-nesting": "error",
            "local/types-in-type-files": "error",
            "local/no-nested-function": "error",
            "local/require-rest-params-tuple": "error",
            "local/cardinality-iso-type-families": "error",
            "local/finite-domain-return-widening": "error",
            "local/fibre-coherence": "error",
            "local/restrict-return-count": "error",
            "local/max-total-depth": "error",
            "local/no-isomorphic-types": "error",
            "local/constructive-elimination": "error",
            "local/defined-literals": "error",
        },
    },

    {
        files: ["**/*.{js,mjs,cjs,ts,mts,cts,jsx,tsx}"],
    },
);
