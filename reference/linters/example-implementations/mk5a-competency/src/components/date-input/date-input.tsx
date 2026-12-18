import { useRef, useState } from "react";

import type {
    IFieldRef,
    IInputControl,
} from "../text-input/text-input.interfaces";
import { TIN_OUTLINE, TIN_OUTLINE_OFF } from "../text-input/text-input.styles";
import type {
    TMakeSync,
    TValueCell,
    TWired,
} from "../text-input/text-input.types";
import { DATE_TYPE } from "./date-input.consts";

const makeSync: TMakeSync = (...args) => [
    function () {
        if (args[1].current !== null) {
            args[0](args[1].current.value);
        }
    },
    args,
];

const DateInput: IInputControl = (...props) => {
    const cell: TValueCell = useState("");
    const ref: IFieldRef<HTMLInputElement> = useRef<HTMLInputElement>(null);
    const wired: TWired<HTMLInputElement> = makeSync(cell[1], ref);
    return (
        <input
            ref={ref}
            type={DATE_TYPE}
            name={props[0].name}
            disabled={props[0].disabled}
            aria-disabled={props[0].disabled}
            value={cell[0]}
            onChange={wired[0]}
            style={props[0].disabled ? TIN_OUTLINE_OFF : TIN_OUTLINE}
        />
    );
};

export { DateInput };
