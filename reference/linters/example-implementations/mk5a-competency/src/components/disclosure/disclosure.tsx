import { createContext, useContext, useRef, useState } from "react";

import type { ISetChecked } from "../checkbox/checkbox.interfaces";
import type { TMakeClick, TToggle } from "../checkbox/checkbox.types";
import type { IChildrenComponent } from "../react/react.interfaces";
import type { IFieldRef } from "../text-input/text-input.interfaces";
import { useOutsideClick } from "../use-outside-click/use-outside-click";
import type { TMakeFlip } from "../popover-select/popover-select.types";
import type { IStepClick } from "../react/react.interfaces";
import { TEXT_DEFAULT } from "../text-action/text-action.styles";
import { SHELL } from "./disclosure.styles";
import type { TOpenCell, TOpenContext } from "./disclosure.types";

const NOOP: ISetChecked<boolean> = (...rest) => rest[0];

const OpenContext: TOpenContext = createContext<TOpenCell>([false, NOOP]);

const toggle: TToggle<boolean> = (...prev) => !prev[0];

const makeClick: TMakeClick = (...args) => [
    function () {
        args[0](args[1]);
    },
    args,
];

const flip: TMakeFlip = (...deps) => (...event) => {
    deps[0](deps[1]);
    return [deps, event[0]];
};

const DisclosureTrigger: IChildrenComponent = (...props) => {
    const cell: TOpenCell = useContext(OpenContext);
    const click: IStepClick = flip(cell[1], toggle);
    return (
        <button
            type="button"
            style={TEXT_DEFAULT}
            aria-expanded={cell[0]}
            onClick={click}
        >
            {props[0].children}
        </button>
    );
};

const DisclosureContent: IChildrenComponent = (...props) => {
    const cell: TOpenCell = useContext(OpenContext);
    return cell[0] ? <div>{props[0].children}</div> : null;
};

const Disclosure: IChildrenComponent = (...props) => {
    const cell: TOpenCell = useState(false);
    const rootRef: IFieldRef<HTMLDivElement> = useRef<HTMLDivElement>(null);
    const close: VoidFunction = makeClick(cell[1], toggle)[0];
    useOutsideClick([rootRef], close, cell[0]);
    return (
        <OpenContext.Provider value={cell}>
            <div ref={rootRef} style={SHELL}>{props[0].children}</div>
        </OpenContext.Provider>
    );
};

export {
    Disclosure,
    DisclosureContent,
    DisclosureTrigger,
    OpenContext
};

