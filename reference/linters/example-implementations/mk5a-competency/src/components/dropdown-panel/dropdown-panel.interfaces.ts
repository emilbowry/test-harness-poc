import type {
    Dispatch,
    FunctionComponent,
    HTMLAttributes,
    MouseEventHandler,
    RefObject,
    SetStateAction,
} from "react";
// All external API's must be wrapped at the boundary with an interface
// to enforce purity
interface ISpanRef extends RefObject<HTMLSpanElement | null> {}

interface IRect extends DOMRect {}

interface ISetState<V extends IRect | null>
    extends Dispatch<SetStateAction<V>> {}

interface IStop extends MouseEventHandler<HTMLDivElement> {}

interface IDivComponent
    extends FunctionComponent<HTMLAttributes<HTMLDivElement>> {}

export type { IDivComponent, IRect, ISetState, ISpanRef, IStop };
