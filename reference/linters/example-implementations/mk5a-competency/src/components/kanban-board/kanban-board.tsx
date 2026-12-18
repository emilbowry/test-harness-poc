import type { IChildrenComponent } from "../react/react.interfaces";
import { EMPTY_COLUMN } from "./kanban-board.consts";
import {
    BOARD,
    BOARD_CARD,
    COLUMN_BOX,
    COLUMN_TITLE,
    EMPTY_NOTE,
} from "./kanban-board.styles";

const Board: IChildrenComponent = (...props) => (
    <div style={BOARD}>{props[0].children}</div>
);

const BoardColumn: IChildrenComponent = (...props) => (
    <div style={COLUMN_BOX}>{props[0].children}</div>
);

const ColumnTitle: IChildrenComponent = (...props) => (
    <h3 style={COLUMN_TITLE}>{props[0].children}</h3>
);

const BoardCard: IChildrenComponent = (...props) => (
    <div style={BOARD_CARD}>{props[0].children}</div>
);

const EmptyColumn: IChildrenComponent = (...props) => (
    <span style={EMPTY_NOTE}>
        {EMPTY_COLUMN}
        {props[0].children}
    </span>
);

export { Board, BoardCard, BoardColumn, ColumnTitle, EmptyColumn };
