import { useEffect, useRef } from "react";

import type { TMakeFocus } from "./autoFocusInput.types";
import type {
    IChildrenComponent,
    IInputRef,
} from "./react.interfaces";

const makeFocus: TMakeFocus = (...deps) => [
    function () {
        deps[0].current && deps[0].current.focus();
    },
    deps,
];

const AutoFocusInput: IChildrenComponent = (...props) => {
    const ref: IInputRef<HTMLInputElement> = useRef<HTMLInputElement>(null);
    useEffect(...makeFocus(ref));
    return (
        <>
            <input ref={ref} />
            {props[0].children}
        </>
    );
};

export { AutoFocusInput };
