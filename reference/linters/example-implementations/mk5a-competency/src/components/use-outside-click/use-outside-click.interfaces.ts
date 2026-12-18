import type { RefObject } from "react";
// All external API's must be wrapped at the boundary with an interface
// to enforce purity
interface IBoundaryRef extends RefObject<HTMLElement | null> {}

interface IEvent extends Event {}

interface IListener extends EventListener {}

export type { IBoundaryRef, IEvent, IListener };
