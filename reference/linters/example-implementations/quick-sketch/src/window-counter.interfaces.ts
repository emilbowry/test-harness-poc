interface IWindowEvent extends Event {}
// All external API's must be wrapped at the boundary with an interface 
// to enforce purity
interface IWindowListener extends EventListener {}

export type { IWindowEvent, IWindowListener };
