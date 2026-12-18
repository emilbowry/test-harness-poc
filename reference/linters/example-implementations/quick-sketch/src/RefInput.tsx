import type { IRefInput } from "./ref-input.interfaces";

const RefInput: IRefInput = (...props) => (
    <label>
        {props[0].children}
        <input ref={props[0].ref} />
    </label>
);

export { RefInput };
