import type { FunctionComponent, ReactElement } from "react";
// All external API's must be wrapped at the boundary with an interface
// to enforce purity
interface IRender extends FunctionComponent {}

interface IElement extends ReactElement {}

interface IMounted<C extends IRender> extends ReactElement<C> {}

export type { IElement, IMounted, IRender };
