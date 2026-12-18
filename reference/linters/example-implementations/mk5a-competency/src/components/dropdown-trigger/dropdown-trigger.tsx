import type { IButton } from "../button/button.interfaces";
import { IconChevronDown } from "../icon/icon";
import type { IChildrenComponent } from "../react/react.interfaces";
import {
    CHEVRON_CLASS,
    HAS_POPUP,
    OPEN_CSS,
    TRIGGER_CLASS,
} from "./dropdown-trigger.consts";
import {
    CHEVRON,
    FILTER_TRIGGER,
    SELECT_TRIGGER,
} from "./dropdown-trigger.styles";

const Chevron: IChildrenComponent = (...props) => (
    <span className={CHEVRON_CLASS} style={CHEVRON}>
        <IconChevronDown />
        {props[0].children}
    </span>
);

const FilterTrigger: IButton = (...props) => (
    <button
        type="button"
        className={TRIGGER_CLASS}
        aria-haspopup={HAS_POPUP}
        aria-expanded={props[0]["aria-expanded"]}
        disabled={props[0].disabled}
        onClick={props[0].onClick}
        style={FILTER_TRIGGER}
    >
        <style>{OPEN_CSS}</style>
        <span>{props[0].children}</span>
        <Chevron />
    </button>
);

const SelectTrigger: IButton = (...props) => (
    <button
        type="button"
        className={TRIGGER_CLASS}
        aria-haspopup={HAS_POPUP}
        aria-expanded={props[0]["aria-expanded"]}
        disabled={props[0].disabled}
        onClick={props[0].onClick}
        style={SELECT_TRIGGER}
    >
        <style>{OPEN_CSS}</style>
        <span>{props[0].children}</span>
        <Chevron />
    </button>
);

export { FilterTrigger, SelectTrigger };
