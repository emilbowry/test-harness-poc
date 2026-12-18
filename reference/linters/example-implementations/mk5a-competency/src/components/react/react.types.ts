import type { IClickEvent, IDivEvent } from "./react.interfaces";

type TClickCell<E extends IClickEvent> = [E];

type TDivCell<E extends IDivEvent> = [E];

export type { TClickCell, TDivCell };
