import type { ESLint, Linter } from "eslint";

interface IESLint extends ESLint {}

interface ILinterOptions extends Linter.LinterOptions {
    noInlineConfig: true;
}
// The single accepted acception in codebase
// since we currently havent implemented
// high-priority-fixes.md§Interface-inconsistency
interface ILinterConfig extends Linter.Config {
    files: Array<"**/*.ts" | "**/*.tsx">;
    linterOptions: ILinterOptions;
}
interface IGlobalIgnores extends Linter.Config {
    ignores: Array<string>;
}
interface ILintResult extends ESLint.LintResult {}

interface ILintMessage extends Linter.LintMessage {}
export type {
    IESLint,
    IGlobalIgnores,
    ILinterConfig,
    ILinterOptions,
    ILintMessage,
    ILintResult
};

