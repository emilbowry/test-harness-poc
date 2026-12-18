import type { IButton } from "./button.interfaces";
import {
    BUTTON_DANGER,
    BUTTON_DANGER_DISABLED,
    BUTTON_PRIMARY,
    BUTTON_PRIMARY_DISABLED,
} from "./button.styles";

const Button: IButton = (...props) => (
    <button
        type="button"
        disabled={props[0].disabled}
        aria-disabled={props[0].disabled}
        onClick={props[0].onClick}
        style={props[0].disabled ? BUTTON_PRIMARY_DISABLED : BUTTON_PRIMARY}
    >
        {props[0].children}
    </button>
);

const DangerButton: IButton = (...props) => (
    <button
        type="button"
        disabled={props[0].disabled}
        aria-disabled={props[0].disabled}
        onClick={props[0].onClick}
        style={props[0].disabled ? BUTTON_DANGER_DISABLED : BUTTON_DANGER}
    >
        {props[0].children}
    </button>
);

const SubmitButton: IButton = (...props) => (
    <button
        type="submit"
        disabled={props[0].disabled}
        aria-disabled={props[0].disabled}
        onClick={props[0].onClick}
        style={props[0].disabled ? BUTTON_PRIMARY_DISABLED : BUTTON_PRIMARY}
    >
        {props[0].children}
    </button>
);

export { Button, DangerButton, SubmitButton };
