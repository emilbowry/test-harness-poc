import type { FunctionComponent, HTMLAttributes } from "react";

interface ILabelProps extends HTMLAttributes<HTMLSpanElement> {}

interface ILabel extends FunctionComponent<ILabelProps> {}

export type { ILabel, ILabelProps };
