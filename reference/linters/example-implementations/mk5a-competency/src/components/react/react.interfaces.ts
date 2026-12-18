import type {
    FunctionComponent,
    MouseEvent,
    MouseEventHandler,
    PropsWithChildren,
} from "react";

interface IChildrenProps extends PropsWithChildren {}

interface IChildrenComponent extends FunctionComponent<IChildrenProps> {}

interface IClickEvent extends MouseEvent<HTMLButtonElement> {}

interface IDivEvent extends MouseEvent<HTMLDivElement> {}

interface IStepClick extends MouseEventHandler<HTMLButtonElement> {}

export type {
    IChildrenComponent,
    IChildrenProps,
    IClickEvent,
    IDivEvent,
    IStepClick,
};
