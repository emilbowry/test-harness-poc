import type { ChangeEvent, ChangeEventHandler } from "react";
// All external API's must be wrapped at the boundary with an interface
// to enforce purity
interface IEditEvent extends ChangeEvent<HTMLInputElement> {}

interface IEditHandler extends ChangeEventHandler<HTMLInputElement> {}

export type { IEditEvent, IEditHandler };
