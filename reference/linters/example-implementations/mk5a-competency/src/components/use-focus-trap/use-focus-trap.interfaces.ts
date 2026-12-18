// All external API's must be wrapped at the boundary with an interface
// to enforce purity
interface IKeyEvent extends KeyboardEvent {}

interface IFocusable extends HTMLElement {}

interface IActive extends Element {}

interface IFoundList<E extends IFocusable> extends NodeListOf<E> {}

export type { IActive, IFocusable, IFoundList, IKeyEvent };
