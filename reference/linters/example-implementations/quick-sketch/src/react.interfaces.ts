import type {
    FunctionComponent,
    PropsWithChildren,
    RefObject,
} from "react";

interface IChildrenProps extends PropsWithChildren {}

interface IChildrenComponent extends FunctionComponent<IChildrenProps> {}

interface IInput extends HTMLInputElement {}

interface IInputRef<E extends IInput> extends RefObject<E | null> {}

export type {
    IChildrenComponent,
    IChildrenProps,
    IInput,
    IInputRef,
};
