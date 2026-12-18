import { useRef, useState } from "react";

import type { TMakeSync, TNameCell, TWired } from "./name-field.types";
import type {
    IChildrenComponent,
    IInputRef,
} from "./react.interfaces";

const makeSync: TMakeSync = (...args) => [
    function () {
        args[1].current === null
            ? args[1].current
            : args[0](args[1].current.value);
    },
    args,
];

const NameField: IChildrenComponent = (...props) => {
    const cell: TNameCell = useState("");
    const ref: IInputRef<HTMLInputElement> = useRef<HTMLInputElement>(null);
    const wired: TWired<HTMLInputElement> = makeSync(cell[1], ref);
    return (
        <span>
            {props[0].children}
            <input ref={ref} value={cell[0]} onChange={wired[0]} />
        </span>
    );
};

export { NameField };
