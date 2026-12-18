import { useContext } from "react";

import type { IChildrenComponent } from "../react/react.interfaces";
import {
    makeKeep,
    SearchContext,
    SearchField,
    WithSearch,
} from "../search-bar/search-bar";
import type { TKeep } from "../search-bar/search-bar.types";
import type { ITabList } from "../tab-bar/tab-bar.interfaces";
import type { TToLeaf } from "../tab-bar/tab-bar.types";
import type { TValueCell } from "../text-input/text-input.types";
import {
    BODY,
    EMPTY_STATE,
    ROW,
    SHELL,
    TOOLBAR,
} from "./searchable-list.styles";

const toRow: TToLeaf = (...cell) => (
    <div key={cell[1]} role="listitem" style={ROW}>
        {cell[0]}
    </div>
);

const Toolbar: IChildrenComponent = (...props) => (
    <div role="search" style={TOOLBAR}>
        <SearchField />
        {props[0].children}
    </div>
);

const Body: ITabList = (...props) => {
    const query: TValueCell = useContext(SearchContext);
    const keep: TKeep = makeKeep(query[0]);
    return (
        <div role="list" style={BODY}>
            {props[0].children.filter(keep).map(toRow)}
        </div>
    );
};

const ListShell: ITabList = (...props) => (
    <div style={SHELL}>
        <Toolbar />
        <Body>{props[0].children}</Body>
    </div>
);

const SearchableList: ITabList = (...props) => (
    <WithSearch>
        <ListShell>{props[0].children}</ListShell>
    </WithSearch>
);

const EmptyState: IChildrenComponent = (...props) => (
    <div style={EMPTY_STATE}>{props[0].children}</div>
);

export { EmptyState, SearchableList };
