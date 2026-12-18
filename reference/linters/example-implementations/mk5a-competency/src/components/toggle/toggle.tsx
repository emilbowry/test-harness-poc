import type { IInputControl } from "../text-input/text-input.interfaces";
import { THUMB_OFF, THUMB_ON, TRACK_OFF, TRACK_ON } from "./toggle.styles";

const ToggleSwitch: IInputControl = (...props) =>
    props[0].checked ? (
        <span style={TRACK_ON}>
            <span style={THUMB_ON} />
        </span>
    ) : (
        <span style={TRACK_OFF}>
            <span style={THUMB_OFF} />
        </span>
    );

export { ToggleSwitch };
