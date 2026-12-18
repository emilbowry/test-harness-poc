import type { FormEvent, FormEventHandler } from "react";

interface IFormEvent extends FormEvent<HTMLFormElement> {}

interface IFormData extends FormData {}

interface ISubmit extends FormEventHandler<HTMLFormElement> {}

export type { IFormData, IFormEvent, ISubmit };
