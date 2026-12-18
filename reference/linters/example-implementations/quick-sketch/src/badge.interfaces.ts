import type { FunctionComponent, HTMLAttributes } from "react";
// All external API's must be wrapped at the boundary with an interface 
// to enforce purity
interface IBadgeProps extends HTMLAttributes<HTMLSpanElement> {}

interface IBadge extends FunctionComponent<IBadgeProps> {}

export type { IBadge, IBadgeProps };

