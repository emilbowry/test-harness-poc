import { createContext, useContext, useState } from "react";

import type { IChildrenComponent } from "../react/react.interfaces";
import type { ISetActive, ITabControl, ITabList } from "./tab-bar.interfaces";
import { TAB_OFF, TAB_ON, barStyle } from "./tab-bar.styles";
import type {
    TActiveCell,
    TActiveContext,
    TIndex,
    TIsActive,
    TMakeSelect,
    TSelectWire,
    TToLeaf,
} from "./tab-bar.types";

const NOOP: ISetActive<number> = (...rest) => rest[0];

const ActiveTabContext: TActiveContext = createContext<TActiveCell>([0, NOOP]);

const isActiveOf: TIsActive = (...ids) => ids[0] === ids[1];

const makeSelect: TMakeSelect = (...args) => [
    function () {
        args[0](args[1]);
    },
    args,
];

const Tab: ITabControl = (...props) => {
    const cell: TActiveCell = useContext(ActiveTabContext);
    const idx: TIndex = Number(props[0].value);
    const wire: TSelectWire<number> = makeSelect(cell[1], idx);
    return (
        <button
            type="button"
            onClick={wire[0]}
            style={isActiveOf(cell[0], idx) ? TAB_ON : TAB_OFF}
        >
            {props[0].children}
        </button>
    );
};

const ToTab: TToLeaf = (...cell) => (
    <Tab key={cell[1]} value={cell[1]}>
        {cell[0]}
    </Tab>
);

const TabList: ITabList = (...props) => (
    <div style={barStyle}>{props[0].children.map(ToTab)}</div>
);

const WithTabBar: IChildrenComponent = (...props) => {
    const cell: TActiveCell = useState(0);
    return (
        <ActiveTabContext value={cell}>{props[0].children}</ActiveTabContext>
    );
};

export { ActiveTabContext, TabList, WithTabBar };
