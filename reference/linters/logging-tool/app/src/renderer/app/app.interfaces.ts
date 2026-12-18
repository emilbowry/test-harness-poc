import type {
    ChangeEvent,
    FormEvent,
} from "react";

interface IEditEvent extends ChangeEvent<HTMLInputElement> {}

interface ISubmitEvent extends FormEvent<HTMLFormElement> {}

export type {
    IEditEvent,
    ISubmitEvent,
};
