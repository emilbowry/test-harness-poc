import type { TField, TLintMetaToMsg } from "./lints.types";

const field: TField = (tag, value) => `<${tag}>${value}</${tag}>`;

const lintMetaToMsg: TLintMetaToMsg = (meta) =>
    "<lint_meta>" +
    meta.flags +
    meta.fix +
    meta.pitfalls +
    meta.avoid +
    meta.related +
    meta.philosophy +
    "</lint_meta>";

export { field, lintMetaToMsg };
