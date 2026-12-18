import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import type { IChildrenComponent } from "../react/react.interfaces";
import { ZERO_PX } from "../tokens/tokens.consts";
import { OFFSET, PANEL_KEYFRAMES } from "./dropdown-panel.consts";
import type {
    IDivComponent,
    IRect,
    ISpanRef,
    IStop,
} from "./dropdown-panel.interfaces";
import { ANCHOR, floatStyle } from "./dropdown-panel.styles";
import type {
    TMakeMeasure,
    TMaybeRect,
    TPx,
    TPxValue,
    TRectCell,
    TSyncRect,
} from "./dropdown-panel.types";

const topOf: TPx = (...args) =>
    args[0] !== null ? `${args[0].bottom + OFFSET}px` : args[1];

const leftOf: TPx = (...args) =>
    args[0] !== null ? `${args[0].left}px` : args[1];

const stop: IStop = (...event) => event[0].stopPropagation();

const syncRect: TSyncRect = (...deps) => {
    if (deps[0].current !== null) {
        const box: IRect = deps[0].current.getBoundingClientRect();
        deps[1](box);
    }
    return deps[0];
};

const makeMeasure: TMakeMeasure = (...deps) => [
    function () {
        syncRect(deps[0], deps[1]);
    },
    deps,
];

const Surface: IDivComponent = (...props) => (
    <div style={props[0].style} onMouseDown={stop}>
        {props[0].children}
    </div>
);

const Panel: IDivComponent = (...props) =>
    typeof document !== "undefined" ? (
        createPortal(
            <Surface style={props[0].style}>{props[0].children}</Surface>,
            document.body,
        )
    ) : (
        <Surface style={props[0].style}>{props[0].children}</Surface>
    );

const DropdownPanel: IChildrenComponent = (...props) => {
    const anchor: ISpanRef = useRef<HTMLSpanElement>(null);
    const cell: TRectCell = useState<TMaybeRect>(null);
    const top: TPxValue = topOf(cell[0], ZERO_PX);
    const left: TPxValue = leftOf(cell[0], ZERO_PX);
    useLayoutEffect(...makeMeasure(anchor, cell[1]));
    return (
        <span ref={anchor} style={ANCHOR}>
            <style>{PANEL_KEYFRAMES}</style>
            <Panel style={floatStyle(top, left)}>{props[0].children}</Panel>
        </span>
    );
};

export { DropdownPanel };
