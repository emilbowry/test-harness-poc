import type { ISetCount } from "./counter.interfaces";

type TPrevCell<S extends number> = [S];

type TUpdater<S extends number> = (...prev: TPrevCell<S>) => S;

type TClickArgs<S extends number> = [ISetCount<S>, TUpdater<S>];

type TClickMaker<S extends number> = [VoidFunction, TClickArgs<S>];

type TMakeClick = <S extends number>(...args: TClickArgs<S>) => TClickMaker<S>;

export type { TPrevCell, TUpdater, TClickArgs, TClickMaker, TMakeClick };
