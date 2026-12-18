import type { PointerEvent, PointerEventHandler } from "react";
// All external API's must be wrapped at the boundary with an interface
// to enforce purity
interface IPointEvent extends PointerEvent<HTMLButtonElement> {}

interface IPointHandler extends PointerEventHandler<HTMLButtonElement> {}

export type { IPointEvent, IPointHandler };
