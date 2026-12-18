import type { ISetChecked } from "./checkbox.interfaces";

type TToggleCell<S extends boolean> = [S];

type TToggle<S extends boolean> = (...prev: TToggleCell<S>) => S;

type TClickArgs<S extends boolean> = [ISetChecked<S>, TToggle<S>];

type TClickWire<S extends boolean> = [VoidFunction, TClickArgs<S>];

type TMakeClick = <S extends boolean>(...args: TClickArgs<S>) => TClickWire<S>;

export type { TClickArgs, TClickWire, TMakeClick, TToggle, TToggleCell };
