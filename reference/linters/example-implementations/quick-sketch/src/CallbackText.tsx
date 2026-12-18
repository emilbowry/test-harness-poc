import type {
    TApplyCallback,
    TCallbackResult,
    TCallbackSource,
    TRenderCallback,
} from "./callback-text.types";
import type { IChildrenComponent } from "./react.interfaces";

const source: TCallbackSource = "alpha";

const renderCallback: TRenderCallback = (...args) => `${args[0]}!`;

const applyCallback: TApplyCallback = (...args) => args[0](args[1]);

const rendered: TCallbackResult<TCallbackSource> = applyCallback(
    renderCallback,
    source,
);

const CallbackText: IChildrenComponent = (...props) => (
    <span>
        {props[0].children}
        {rendered}
    </span>
);

export { CallbackText };
