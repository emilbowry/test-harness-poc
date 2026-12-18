import { createContext, useContext, useState } from "react";

import { IconSearch } from "../icon/icon";
import { EMPTY } from "../popover-select/popover-select.consts";
import type { IChildrenComponent } from "../react/react.interfaces";
import type {
    IInputControl,
    ISetValue,
} from "../text-input/text-input.interfaces";
import { TIN_OUTLINE } from "../text-input/text-input.styles";
import type { TValueCell } from "../text-input/text-input.types";
import { SEARCH_PLACEHOLDER } from "./search-bar.consts";
import type { IEditHandler } from "./search-bar.interfaces";
import { SEARCH_BAR_ICON, SEARCH_BAR_ROW } from "./search-bar.styles";
import type {
    TMakeKeep,
    TMakeMatch,
    TMakeType,
    TSearchContext,
} from "./search-bar.types";

const NOOP: ISetValue<string> = (...rest) => rest[0];

const SearchContext: TSearchContext = createContext<TValueCell>([
    EMPTY,
    NOOP,
]);

const makeType: TMakeType = (...deps) => (...event) => {
    deps[0](event[0].currentTarget.value);
    return [deps, event[0]];
};

const makeMatch: TMakeMatch = (...needle) => (...hay) =>
    hay[0].includes(needle[0]);

const makeKeep: TMakeKeep = (...needle) => (...cell) =>
    String(cell[0]).includes(needle[0]);

const WithSearch: IChildrenComponent = (...props) => {
    const cell: TValueCell = useState<string>(EMPTY);
    return (
        <SearchContext value={cell}>{props[0].children}</SearchContext>
    );
};

const SearchInput: IInputControl = (...props) => {
    const cell: TValueCell = useContext(SearchContext);
    const edit: IEditHandler = makeType(cell[1]);
    return (
        <input
            type="search"
            value={cell[0]}
            onChange={edit}
            placeholder={props[0].placeholder}
            style={TIN_OUTLINE}
        />
    );
};

const SearchField: IChildrenComponent = (...props) => (
    <div style={SEARCH_BAR_ROW}>
        <IconSearch aria-hidden style={SEARCH_BAR_ICON} />
        <SearchInput placeholder={SEARCH_PLACEHOLDER} />
        {props[0].children}
    </div>
);

export { makeKeep, makeMatch, SearchContext, SearchField, WithSearch };
