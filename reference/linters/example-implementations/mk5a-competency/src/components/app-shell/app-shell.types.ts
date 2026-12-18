import type { ISetChecked } from "../checkbox/checkbox.interfaces";
import type { TEscDeps } from "../overlay/overlay.types";
import type { ISetActive } from "../tab-bar/tab-bar.interfaces";
import type { IClickEvent } from "../react/react.interfaces";
import type { TClickCell } from "../react/react.types";
import type { IPointEvent } from "./app-shell.interfaces";

type TPanelMinPx = "240px";

type TPanelStart = 280;

type TPanelMin = 240;

type TGoArgs<S extends number> = [ISetActive<S>, S, ISetChecked<boolean>];

type TGoResult<S extends number, E extends IClickEvent> = [TGoArgs<S>, E];

type TMakeGo = <S extends number>(
    ...deps: TGoArgs<S>
) => <E extends IClickEvent>(...event: TClickCell<E>) => TGoResult<S, E>;

type TPointCell<E extends IPointEvent> = [E];

type TGripResult<E extends IPointEvent> = [TEscDeps, E];

type TMakeGrip = (
    ...deps: TEscDeps
) => <E extends IPointEvent>(...event: TPointCell<E>) => TGripResult<E>;

type TSlideDeps = [ISetActive<number>, boolean];

type TSlideResult<E extends IPointEvent> = [TSlideDeps, E];

type TMakeSlide = (
    ...deps: TSlideDeps
) => <E extends IPointEvent>(...event: TPointCell<E>) => TSlideResult<E>;

export type {
    TGoArgs,
    TGoResult,
    TGripResult,
    TMakeGo,
    TMakeGrip,
    TMakeSlide,
    TPanelMin,
    TPanelMinPx,
    TPanelStart,
    TPointCell,
    TSlideDeps,
    TSlideResult,
};
