import type { FunctionComponent, SVGProps } from "react";

interface IIconProps extends SVGProps<SVGSVGElement> {}

interface IIcon extends FunctionComponent<IIconProps> {}

export type { IIcon, IIconProps };
