import type { FormEvent, FormEventHandler } from "react";
// All external API's must be wrapped at the boundary with an interface 
// to enforce purity
interface ISubmitEvent extends FormEvent<HTMLFormElement> {}

interface ISubmitHandler extends FormEventHandler<HTMLFormElement> {}

export type { ISubmitEvent, ISubmitHandler };
