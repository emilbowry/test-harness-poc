import type { FunctionComponent, HTMLAttributes } from "react";

interface IDividerProps extends HTMLAttributes<HTMLHRElement> {}

interface IDividerColumnProps extends HTMLAttributes<HTMLDivElement> {}

interface IDivider extends FunctionComponent<IDividerProps> {}

interface IDividerColumn extends FunctionComponent<IDividerColumnProps> {}

export type {
    IDivider,
    IDividerColumn,
    IDividerColumnProps,
    IDividerProps,
};
