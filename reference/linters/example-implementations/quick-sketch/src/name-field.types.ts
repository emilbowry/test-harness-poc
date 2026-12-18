import type { ISetName } from "./name-field.interfaces";
import type { IInput, IInputRef } from "./react.interfaces";

type TNameCell = [string, ISetName];

type TSyncArgs<E extends IInput> = [ISetName, IInputRef<E>];

type TWired<E extends IInput> = [VoidFunction, TSyncArgs<E>];

type TMakeSync = <E extends IInput>(...args: TSyncArgs<E>) => TWired<E>;

export type { TNameCell, TSyncArgs, TWired, TMakeSync };
