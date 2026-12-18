import { IconCheck } from "../icon/icon";
import type { IInputControl } from "../text-input/text-input.interfaces";
import { CHECKBOX_OFF, CHECKBOX_ON } from "./checkbox.styles";

const Checkbox: IInputControl = (...props) =>
    props[0].checked ? (
        <span style={CHECKBOX_ON}>
            <IconCheck />
        </span>
    ) : (
        <span style={CHECKBOX_OFF} />
    );

export { Checkbox };
