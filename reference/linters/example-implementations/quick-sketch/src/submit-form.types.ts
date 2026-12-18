import type {
    ISetName,
} from "./name-field.interfaces";
import type { IInput, IInputRef } from "./react.interfaces";
import type { ISubmitEvent } from "./submit-form.interfaces";

type TSubmitDeps = [ISetName, IInputRef<IInput>];

type TSubmitEvent<E extends ISubmitEvent> = [E];

type TSubmitResult<T extends TSubmitDeps, E extends ISubmitEvent> = [T, E];

type TSubmitHandler<T extends TSubmitDeps> = <E extends ISubmitEvent>(
    ...event: TSubmitEvent<E>
) => TSubmitResult<T, E>;

type TMakeSubmit = <T extends TSubmitDeps>(
    ...deps: T
) => TSubmitHandler<T>;

export type {
    TMakeSubmit,
    TSubmitDeps,
    TSubmitEvent,
    TSubmitHandler,
    TSubmitResult,
};
