import { useRef, useState } from "react";

import { ROWS_DEFAULT } from "./text-input.consts";
import type {
    IAreaControl,
    IFieldRef,
    IInputControl,
} from "./text-input.interfaces";
import {
    TIN_AREA_FILLED,
    TIN_AREA_FILLED_OFF,
    TIN_AREA_OUTLINE,
    TIN_AREA_OUTLINE_OFF,
    TIN_FILLED,
    TIN_FILLED_OFF,
    TIN_OUTLINE,
    TIN_OUTLINE_OFF,
} from "./text-input.styles";
import type { TMakeSync, TValueCell, TWired } from "./text-input.types";

const makeSync: TMakeSync = (...args) => [
    function () {
        if (args[1].current !== null) {
            args[0](args[1].current.value);
        }
    },
    args,
];

const TextInput: IInputControl = (...props) => {
    const cell: TValueCell = useState("");
    const ref: IFieldRef<HTMLInputElement> = useRef<HTMLInputElement>(null);
    const wired: TWired<HTMLInputElement> = makeSync(cell[1], ref);
    return (
        <input
            ref={ref}
            type={props[0].type}
            name={props[0].name}
            placeholder={props[0].placeholder}
            disabled={props[0].disabled}
            aria-disabled={props[0].disabled}
            value={cell[0]}
            onChange={wired[0]}
            style={props[0].disabled ? TIN_OUTLINE_OFF : TIN_OUTLINE}
        />
    );
};

const FilledTextInput: IInputControl = (...props) => {
    const cell: TValueCell = useState("");
    const ref: IFieldRef<HTMLInputElement> = useRef<HTMLInputElement>(null);
    const wired: TWired<HTMLInputElement> = makeSync(cell[1], ref);
    return (
        <input
            ref={ref}
            type={props[0].type}
            name={props[0].name}
            placeholder={props[0].placeholder}
            disabled={props[0].disabled}
            aria-disabled={props[0].disabled}
            value={cell[0]}
            onChange={wired[0]}
            style={props[0].disabled ? TIN_FILLED_OFF : TIN_FILLED}
        />
    );
};

const TextArea: IAreaControl = (...props) => {
    const cell: TValueCell = useState("");
    const ref: IFieldRef<HTMLTextAreaElement> =
        useRef<HTMLTextAreaElement>(null);
    const wired: TWired<HTMLTextAreaElement> = makeSync(cell[1], ref);
    return (
        <textarea
            ref={ref}
            name={props[0].name}
            placeholder={props[0].placeholder}
            disabled={props[0].disabled}
            aria-disabled={props[0].disabled}
            rows={ROWS_DEFAULT}
            value={cell[0]}
            onChange={wired[0]}
            style={props[0].disabled ? TIN_AREA_OUTLINE_OFF : TIN_AREA_OUTLINE}
        />
    );
};

const FilledTextArea: IAreaControl = (...props) => {
    const cell: TValueCell = useState("");
    const ref: IFieldRef<HTMLTextAreaElement> =
        useRef<HTMLTextAreaElement>(null);
    const wired: TWired<HTMLTextAreaElement> = makeSync(cell[1], ref);
    return (
        <textarea
            ref={ref}
            name={props[0].name}
            placeholder={props[0].placeholder}
            disabled={props[0].disabled}
            aria-disabled={props[0].disabled}
            rows={ROWS_DEFAULT}
            value={cell[0]}
            onChange={wired[0]}
            style={props[0].disabled ? TIN_AREA_FILLED_OFF : TIN_AREA_FILLED}
        />
    );
};

export { FilledTextArea, FilledTextInput, TextArea, TextInput };
