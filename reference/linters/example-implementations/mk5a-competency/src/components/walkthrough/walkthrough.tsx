import { createContext, useContext, useState } from "react";

import { Button } from "../button/button";
import type {
    IDivComponent,
} from "../dropdown-panel/dropdown-panel.interfaces";
import type { IStop } from "../dropdown-panel/dropdown-panel.interfaces";
import type {
    TFragmentCell,
} from "../metadata-line/metadata-line.types";
import { EMPTY } from "../popover-select/popover-select.consts";
import type {
    IChildrenComponent,
    IStepClick,
} from "../react/react.interfaces";
import type {
    ISetActive,
    ITabControl,
} from "../tab-bar/tab-bar.interfaces";
import type {
    TActiveCell,
    TActiveContext,
    TIndex,
} from "../tab-bar/tab-bar.types";
import { TEXT_DEFAULT } from "../text-action/text-action.styles";
import type { TFlag } from "../popover-select/popover-select.types";
import type { TMakeStep } from "../wizard/wizard.types";
import { WALK_OFF } from "./walkthrough.consts";
import { SCRIM_FULL } from "./walkthrough.styles";
import type {
    TMakeStride,
    TPickStep,
    TStrideContext,
} from "./walkthrough.types";

const NOOP: ISetActive<number> = (...rest) => rest[0];

const WalkContext: TActiveContext = createContext<TActiveCell>([
    WALK_OFF,
    NOOP,
]);

const StrideContext: TStrideContext = createContext<
    TFragmentCell<string>
>([EMPTY, 0]);

const jump: TMakeStep = (...deps) => (...event) => {
    deps[0](deps[1]);
    return [deps, event[0]];
};

const pickStep: TPickStep = (...args) => (args[0] ? args[1] : args[2]);

const makeStride: TMakeStride = (...deps) => (...event) => {
    if (deps[2]) {
        deps[0](deps[1]);
    }
    return [deps, event[0]];
};

const WithWalk: IChildrenComponent = (...props) => {
    const cell: TActiveCell = useState<number>(WALK_OFF);
    return <WalkContext value={cell}>{props[0].children}</WalkContext>;
};

const WalkTarget: IDivComponent = (...props) => (
    <div className={props[0].className}>{props[0].children}</div>
);

const WalkGate: IDivComponent = (...props) => {
    const cell: TActiveCell = useContext(WalkContext);
    const stride: TFragmentCell<string> = useContext(StrideContext);
    const here: TFlag = stride[0] === props[0].className;
    const bump: TIndex = cell[0] + 1;
    const stop: TFlag = bump >= stride[1];
    const to: TIndex = pickStep(stop, WALK_OFF, bump);
    const go: IStop = makeStride(cell[1], to, here);
    return (
        <div className={props[0].className} onClick={go}>
            {props[0].children}
        </div>
    );
};

const WalkStart: IChildrenComponent = (...props) => {
    const cell: TActiveCell = useContext(WalkContext);
    const click: IStepClick = jump(cell[1], 0);
    return (
        <button type="button" style={TEXT_DEFAULT} onClick={click}>
            {props[0].children}
        </button>
    );
};

const WalkScrim: ITabControl = (...props) => {
    const cell: TActiveCell = useContext(WalkContext);
    const len: TIndex = Number(props[0].value);
    const bump: TIndex = cell[0] + 1;
    const done: TFlag = bump >= len;
    const to: TIndex = pickStep(done, WALK_OFF, bump);
    const click: IStepClick = jump(cell[1], to);
    return (
        <button type="button" style={SCRIM_FULL} onClick={click}>
            {props[0].children}
        </button>
    );
};

const WalkNext: ITabControl = (...props) => {
    const cell: TActiveCell = useContext(WalkContext);
    const len: TIndex = Number(props[0].value);
    const bump: TIndex = cell[0] + 1;
    const done: TFlag = bump >= len;
    const to: TIndex = pickStep(done, WALK_OFF, bump);
    const click: IStepClick = jump(cell[1], to);
    return <Button onClick={click}>{props[0].children}</Button>;
};

export {
    StrideContext,
    WalkContext,
    WalkGate,
    WalkNext,
    WalkScrim,
    WalkStart,
    WalkTarget,
    WithWalk,
};
