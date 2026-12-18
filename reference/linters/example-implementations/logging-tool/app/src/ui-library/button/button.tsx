import type { IButton } from "./button.interfaces.js";
import { BUTTON, BUTTON_DISABLED } from "./button.styles.js";

const Button: IButton = (...props) => (
    <button
        type={props[0].type}
        disabled={props[0].disabled}
        aria-disabled={props[0].disabled}
        onClick={props[0].onClick}
        style={props[0].disabled ? BUTTON_DISABLED : BUTTON}
    >
        {props[0].children}
    </button>
);

export { Button };
