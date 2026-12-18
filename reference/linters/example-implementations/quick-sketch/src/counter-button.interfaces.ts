import type { ButtonHTMLAttributes, FunctionComponent } from "react";
// All external API's must be wrapped at the boundary with an interface 
// to enforce purity
interface ICounterButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {}

interface ICounterButton extends FunctionComponent<ICounterButtonProps> {}

export type { ICounterButton, ICounterButtonProps };
