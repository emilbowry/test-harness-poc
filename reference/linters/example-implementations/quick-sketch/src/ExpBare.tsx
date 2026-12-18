import { useEffect, useRef } from "react";

import type { TMakeFocus } from "./ExpBare.types";
import type {
    IChildrenComponent,
    IInput,
    IInputRef,
} from "./react.interfaces";

const makeFocus: TMakeFocus = (...deps) => [
    function () {
        deps[0].current && deps[0].current.focus();
    },
    deps,
];

const ExpBare: IChildrenComponent = (...props) => {
    const ref: IInputRef<IInput> = useRef<IInput>(null);
    useEffect(...makeFocus(ref));
    return (
        <>
            <input ref={ref} />
            {props[0].children}
        </>
    );
};

export { ExpBare };
