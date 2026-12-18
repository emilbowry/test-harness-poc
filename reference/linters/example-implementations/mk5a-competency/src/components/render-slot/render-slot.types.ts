import type {
    IElement,
    IMounted,
    IRender,
} from "./render-slot.interfaces";

type TMaybeNode<N extends IElement> = N | null;

type TNodeCell<N extends IElement> = [TMaybeNode<N>, N];

type TMaterialiseNode = <N extends IElement>(...slot: TNodeCell<N>) => N;

type TRenderCell<C extends IRender> = [C];

type TMaterialiseRender = <C extends IRender>(
    ...fn: TRenderCell<C>
) => IMounted<C>;

export type {
    TMaterialiseNode,
    TMaterialiseRender,
    TMaybeNode,
    TNodeCell,
    TRenderCell,
};
