import { useRef, useState } from "react";

import type { TNameCell } from "./name-field.types";
import type {
    IChildrenComponent,
    IInput,
    IInputRef,
} from "./react.interfaces";
import type { ISubmitHandler } from "./submit-form.interfaces";
import type { TMakeSubmit } from "./submit-form.types";

const makeSubmit: TMakeSubmit = (...deps) => (...event) => {
    event[0].preventDefault();
    deps[1].current === null
        ? deps[0]("")
        : deps[0](deps[1].current.value);
    return [deps, event[0]];
};

const SubmitForm: IChildrenComponent = (...props) => {
    const cell: TNameCell = useState("");
    const ref: IInputRef<IInput> = useRef<IInput>(null);
    const submit: ISubmitHandler = makeSubmit(cell[1], ref);
    return (
        <form onSubmit={submit}>
            {props[0].children}
            <input ref={ref} />
            <button type="submit">Submit</button>
            {cell[0]}
        </form>
    );
};

export { SubmitForm };
