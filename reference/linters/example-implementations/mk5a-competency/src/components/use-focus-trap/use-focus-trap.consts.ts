import type {
    TEls,
    TFocusQuery,
    TKeydown,
    TTab,
} from "./use-focus-trap.types";

const TAB: TTab = "Tab";

const KEYDOWN: TKeydown = "keydown";

const FOCUS_QUERY: TFocusQuery =
    "a[href], button, input, select, textarea, [tabindex]";

const NONE_ELS: TEls = [];

export { FOCUS_QUERY, KEYDOWN, NONE_ELS, TAB };
