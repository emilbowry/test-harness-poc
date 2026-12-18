import type { IChildrenComponent } from "./react.interfaces";

const DeferredPanel: IChildrenComponent = (...props) => (
    <div>{props[0].children}</div>
);

export { DeferredPanel as default };
