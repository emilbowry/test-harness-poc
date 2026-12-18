import type { ButtonHTMLAttributes, FunctionComponent } from "react";

interface IButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {}

interface IButton extends FunctionComponent<IButtonProps> {}

export type { IButton, IButtonProps };
