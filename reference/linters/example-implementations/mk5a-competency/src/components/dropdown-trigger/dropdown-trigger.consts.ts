import type {
    TChevronClass,
    TFilterHeight,
    THasPopup,
    TOpenCss,
    TTriggerClass,
} from "./dropdown-trigger.types";

const TRIGGER_CLASS: TTriggerClass = "dropdown-trigger";

const CHEVRON_CLASS: TChevronClass = "dropdown-chevron";

const FILTER_HEIGHT: TFilterHeight = "32px";

const HAS_POPUP: THasPopup = "listbox";

const OPEN_CSS: TOpenCss =
    `.dropdown-trigger[aria-expanded=true]{border-color:rgb(var(--accent))}${
        ".dropdown-trigger[aria-expanded=true] .dropdown-chevron"
    }{transform:rotate(180deg)}`;

export { CHEVRON_CLASS, FILTER_HEIGHT, HAS_POPUP, OPEN_CSS, TRIGGER_CLASS };
