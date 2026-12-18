import type { IInput, IInputRef } from "./react.interfaces";

type TFocusList = [IInputRef<IInput>, ...Array<IInputRef<IInput>>];

type TWired<T extends TFocusList> = [VoidFunction, T];

type TMakeFocus = <T extends TFocusList>(...deps: T) => TWired<T>;

export type { TFocusList, TWired, TMakeFocus };
