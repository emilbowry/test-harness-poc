import type {
    ButtonHTMLAttributes,
    Context,
    Dispatch,
    FunctionComponent,
    PropsWithChildren,
    ReactElement,
    ReactNode,
    SetStateAction,
} from "react";

interface ISetActive<S extends number> extends Dispatch<SetStateAction<S>> {}

interface ITab<S extends ReactNode> extends ReactElement<S, "button"> {}

interface ITabControl
    extends FunctionComponent<ButtonHTMLAttributes<HTMLButtonElement>> {}

interface IContext<T extends Array<unknown>> extends Context<T> {}

interface ITabListProps extends PropsWithChildren {
    children: Array<ReactNode>;
}

interface ITabList extends FunctionComponent<ITabListProps> {}

export type {
    IContext,
    ReactNode as IReactNode,
    ISetActive,
    ITab,
    ITabControl,
    ITabList,
    ITabListProps,
};
