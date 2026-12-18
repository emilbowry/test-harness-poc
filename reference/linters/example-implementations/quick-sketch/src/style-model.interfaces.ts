import type { Properties } from "csstype";
import type { CSSProperties } from "react";
// All external API's must be wrapped at the boundary with an interface 
// to enforce purity
interface IInlineStyle extends CSSProperties {}

interface ISheetDeclarations extends Properties {}

interface IComputedSheetDeclarations<
    L extends string,
    T extends string,
> extends Properties<L, T> {}

export type {
    IComputedSheetDeclarations, IInlineStyle, ISheetDeclarations
};

