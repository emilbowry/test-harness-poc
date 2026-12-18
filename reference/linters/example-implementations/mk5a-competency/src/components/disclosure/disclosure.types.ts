import type { ISetChecked } from "../checkbox/checkbox.interfaces";
import type { IContext } from "../tab-bar/tab-bar.interfaces";

type TOpenCell = [boolean, ISetChecked<boolean>];

type TOpenContext = IContext<TOpenCell>;

export type { TOpenCell, TOpenContext };
