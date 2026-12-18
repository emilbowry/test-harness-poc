import type { IChildrenComponent } from "./react.interfaces";

const Text: IChildrenComponent = (...props) => <span>{props[0].children}</span>;

export { Text };
