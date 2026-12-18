import { useId } from "react";

import type { IChildrenComponent } from "./react.interfaces";

const LabeledField: IChildrenComponent = (...props) => {
    const id: ReturnType<typeof useId> = useId();
    return (
        <>
            <label htmlFor={id}>{props[0].children}</label>
            <input id={id} type="text" />
        </>
    );
};

export { LabeledField };
