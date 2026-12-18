import type { FunctionComponent, SVGAttributes } from "react";

interface ICircleProps extends SVGAttributes<SVGCircleElement> {}

interface IDonutSlice extends FunctionComponent<ICircleProps> {}

export type { ICircleProps, IDonutSlice };
