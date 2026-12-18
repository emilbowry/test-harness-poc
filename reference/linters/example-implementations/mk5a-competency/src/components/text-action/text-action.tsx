import type { IButton } from "../button/button.interfaces";
import {
    TEXT_APPROVE,
    TEXT_APPROVE_DISABLED,
    TEXT_DANGER,
    TEXT_DANGER_DISABLED,
    TEXT_DEFAULT,
    TEXT_DEFAULT_DISABLED,
} from "./text-action.styles";

const TextAction: IButton = (...props) => (
    <button
        type="button"
        disabled={props[0].disabled}
        aria-disabled={props[0].disabled}
        onClick={props[0].onClick}
        style={props[0].disabled ? TEXT_DEFAULT_DISABLED : TEXT_DEFAULT}
    >
        {props[0].children}
    </button>
);

const ApproveTextAction: IButton = (...props) => (
    <button
        type="button"
        disabled={props[0].disabled}
        aria-disabled={props[0].disabled}
        onClick={props[0].onClick}
        style={props[0].disabled ? TEXT_APPROVE_DISABLED : TEXT_APPROVE}
    >
        {props[0].children}
    </button>
);

const DestructiveTextAction: IButton = (...props) => (
    <button
        type="button"
        disabled={props[0].disabled}
        aria-disabled={props[0].disabled}
        onClick={props[0].onClick}
        style={props[0].disabled ? TEXT_DANGER_DISABLED : TEXT_DANGER}
    >
        {props[0].children}
    </button>
);

export { ApproveTextAction, DestructiveTextAction, TextAction };
