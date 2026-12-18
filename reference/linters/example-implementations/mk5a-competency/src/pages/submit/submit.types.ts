import type { ISetActive } from "../../components/tab-bar/tab-bar.interfaces";
import type { TIndex } from "../../components/tab-bar/tab-bar.types";
import type { ISetTasks } from "../../features/session/session.interfaces";
import type {
    TEntries,
    TTask,
    TTasks,
} from "../../features/session/session.types";
import type { IFormData, IFormEvent } from "./submit.interfaces";

type TFormWidth = "480px";

type TSteps = ["Subsystem", "Task / VMI", "Details"];

type TAtSubsystem = 0;

type TEntryValue = ReturnType<IFormData["get"]>;

type TPickCell<S extends TTask> = [Array<S>, TIndex, S];

type TPickOf = <S extends TTask>(...args: TPickCell<S>) => S;

type TGroupCell<S extends TTasks> = [Array<S>, TIndex, S];

type TPickGroup = <S extends TTasks>(...args: TGroupCell<S>) => S;

type TValidArgs = [TIndex, TIndex, TTask];

type TIsValid = (...args: TValidArgs) => boolean;

type TDest = 1 | 2;

type TDestArgs<D extends TDest> = [boolean, D, D];

type TDestOf = <D extends TDest>(...args: TDestArgs<D>) => D;

type TSubmitDeps = [ISetTasks<TEntries>, TEntries, ISetActive<number>];

type TSubmitCell<E extends IFormEvent> = [E];

type TSubmitResult<E extends IFormEvent> = [TSubmitDeps, E];

type TMakeSubmit = (
    ...deps: TSubmitDeps
) => <E extends IFormEvent>(...event: TSubmitCell<E>) => TSubmitResult<E>;

export type {
    TAtSubsystem,
    TDest,
    TDestOf,
    TEntryValue,
    TFormWidth,
    TGroupCell,
    TIsValid,
    TMakeSubmit,
    TPickCell,
    TPickGroup,
    TPickOf,
    TSteps,
    TSubmitCell,
    TSubmitDeps,
    TSubmitResult,
    TValidArgs,
};
