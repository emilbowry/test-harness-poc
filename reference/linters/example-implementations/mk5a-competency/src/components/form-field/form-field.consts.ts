import type {
    TErrorText,
    THintText,
    TLabelText,
    TMicroLabelTracking,
    TRequiredMark,
} from "./form-field.types";

const LABEL_TEXT: TLabelText = "Email";

const HINT_TEXT: THintText = "We never share your address.";

const ERROR_TEXT: TErrorText = "Enter a valid email address.";

const REQUIRED_MARK: TRequiredMark = "*";

const MICRO_LABEL_TRACKING: TMicroLabelTracking = "0.6px";

export {
    ERROR_TEXT,
    HINT_TEXT,
    LABEL_TEXT,
    MICRO_LABEL_TRACKING,
    REQUIRED_MARK,
};
