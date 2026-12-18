import type {
    Dispatch,
    EffectCallback,
    FunctionComponent,
    PropsWithChildren,
    ReactElement,
    SetStateAction,
} from "react";
import type { Root } from "react-dom/client";

interface IChildrenProps extends PropsWithChildren {}

interface IChildrenComponent extends FunctionComponent<IChildrenProps> {}

interface IComponent<P extends object> extends FunctionComponent<P> {}

interface IRender extends FunctionComponent {}

interface IAnyElement extends ReactElement<object> {}

interface IElement<P extends object> extends ReactElement<P> {}

interface IReactRoot extends Root {}

interface ISetState<S extends unknown> extends Dispatch<SetStateAction<S>> {}

interface IEffectCallback extends EffectCallback {}

export type {
    IChildrenComponent,
    IChildrenProps,
    IComponent,
    IAnyElement,
    IElement,
    IEffectCallback,
    IReactRoot,
    IRender,
    ISetState,
};
