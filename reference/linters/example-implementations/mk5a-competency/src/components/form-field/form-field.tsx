import type { IChildrenComponent } from "../react/react.interfaces";
import {
    ERROR_TEXT,
    HINT_TEXT,
    LABEL_TEXT,
    REQUIRED_MARK,
} from "./form-field.consts";
import {
    errorStyle,
    hintStyle,
    labelStyle,
    requiredStyle,
    stackStyle,
} from "./form-field.styles";

const FieldLabel: IChildrenComponent = (...props) => (
    <label style={labelStyle}>
        {props[0].children}
        <span style={requiredStyle} aria-hidden="true">
            {REQUIRED_MARK}
        </span>
    </label>
);

const FieldHint: IChildrenComponent = (...props) => (
    <span style={hintStyle}>{props[0].children}</span>
);

const FieldError: IChildrenComponent = (...props) => (
    <span style={errorStyle} role="alert">
        {props[0].children}
    </span>
);

const FormField: IChildrenComponent = (...props) => (
    <div style={stackStyle}>
        <FieldLabel>{LABEL_TEXT}</FieldLabel>
        {props[0].children}
        <FieldHint>{HINT_TEXT}</FieldHint>
    </div>
);

const FormFieldInvalid: IChildrenComponent = (...props) => (
    <div style={stackStyle}>
        <FieldLabel>{LABEL_TEXT}</FieldLabel>
        {props[0].children}
        <FieldError>{ERROR_TEXT}</FieldError>
    </div>
);

export { FieldError, FieldHint, FieldLabel, FormField, FormFieldInvalid };
