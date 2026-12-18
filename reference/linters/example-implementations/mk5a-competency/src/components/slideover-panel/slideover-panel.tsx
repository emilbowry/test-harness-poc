import { useContext, useRef, useState } from "react";

import {
    makeGrip,
    makeStill,
    WidthContext,
} from "../app-shell/app-shell";
import { PANEL_MIN, PANEL_MIN_PX } from "../app-shell/app-shell.consts";
import type { IPointHandler } from "../app-shell/app-shell.interfaces";
import { GRIP_LEFT } from "../app-shell/app-shell.styles";
import type { TMakeSlide } from "../app-shell/app-shell.types";
import { OpenContext } from "../disclosure/disclosure";
import type { TOpenCell } from "../disclosure/disclosure.types";
import type { IStop } from "../dropdown-panel/dropdown-panel.interfaces";
import type {
    IChildrenComponent,
} from "../react/react.interfaces";
import type { IStyle } from "../style/style.interfaces";
import type { TActiveCell, TIndex } from "../tab-bar/tab-bar.types";
import type { IFieldRef } from "../text-input/text-input.interfaces";
import { useFocusTrap } from "../use-focus-trap/use-focus-trap";
import { SLIDE_START } from "./slideover-panel.consts";
import { SLIDEOVER, slideOf } from "./slideover-panel.styles";

const stop: IStop = (...event) => event[0].stopPropagation();

const makePull: TMakeSlide = (...deps) => (...event) => {
    const span: TIndex = document.documentElement.clientWidth;
    const off: TIndex = span - event[0].clientX;
    const wide: TIndex = Math.max(off, PANEL_MIN);
    if (deps[1]) {
        deps[0](wide);
    }
    return [deps, event[0]];
};

const SlideBody: IChildrenComponent = (...props) => {
    const cell: TOpenCell = useContext(OpenContext);
    const ref: IFieldRef<HTMLDivElement> = useRef<HTMLDivElement>(null);
    useFocusTrap(ref, cell[0]);
    return (
        <div ref={ref} style={SLIDEOVER}>
            {props[0].children}
        </div>
    );
};

const SlideGrip: IChildrenComponent = (...props) => {
    const wide: TActiveCell = useContext(WidthContext);
    const drag: TOpenCell = useState(false);
    const down: IPointHandler = makeGrip(drag[1]);
    const lift: IPointHandler = makeStill(drag[1]);
    const move: IPointHandler = makePull(wide[1], drag[0]);
    return (
        <button
            type="button"
            style={GRIP_LEFT}
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={lift}
        >
            {props[0].children}
        </button>
    );
};

const SlideFrame: IChildrenComponent = (...props) => {
    const wide: TActiveCell = useContext(WidthContext);
    const span: IStyle<string> = slideOf(wide[0], PANEL_MIN_PX);
    return (
        <div style={span} onMouseDown={stop} role="dialog">
            <SlideBody>{props[0].children}</SlideBody>
            <SlideGrip />
        </div>
    );
};

const SlideoverPanel: IChildrenComponent = (...props) => {
    const wide: TActiveCell = useState<number>(SLIDE_START);
    return (
        <WidthContext value={wide}>
            <SlideFrame>{props[0].children}</SlideFrame>
        </WidthContext>
    );
};

export { SlideoverPanel };
