import { useContext, useRef } from "react";

import { OpenContext } from "../disclosure/disclosure";
import type { TOpenCell } from "../disclosure/disclosure.types";
import type { IStop } from "../dropdown-panel/dropdown-panel.interfaces";
import type {
    IChildrenComponent,
} from "../react/react.interfaces";
import type { IFieldRef } from "../text-input/text-input.interfaces";
import { useFocusTrap } from "../use-focus-trap/use-focus-trap";
import { DIALOG } from "./modal-dialog.styles";

const stop: IStop = (...event) => event[0].stopPropagation();

const ModalDialog: IChildrenComponent = (...props) => {
    const cell: TOpenCell = useContext(OpenContext);
    const ref: IFieldRef<HTMLDivElement> = useRef<HTMLDivElement>(null);
    useFocusTrap(ref, cell[0]);
    return (
        <div ref={ref} style={DIALOG} onMouseDown={stop} role="dialog">
            {props[0].children}
        </div>
    );
};

export { ModalDialog };
