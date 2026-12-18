import type { IChildrenComponent } from "../react/react.interfaces";
import type { ITabList } from "../tab-bar/tab-bar.interfaces";
import type { TToLeaf } from "../tab-bar/tab-bar.types";
import {
    CELL,
    HEAD_CELL,
    ROW_BASE,
    ROW_STRIPED,
    statusPillStyle,
} from "./admin-table-row.styles";

const StatusPill: IChildrenComponent = (...props) => (
    <span style={statusPillStyle("24px")}>{props[0].children}</span>
);

const toCell: TToLeaf = (...cell) => (
    <div key={cell[1]} style={CELL}>
        {cell[0]}
    </div>
);

const toHead: TToLeaf = (...cell) => (
    <div key={cell[1]} style={HEAD_CELL}>
        {cell[0]}
    </div>
);

const AdminTableHeader: ITabList = (...props) => (
    <div style={ROW_BASE} role="row">{props[0].children.map(toHead)}</div>
);

const AdminTableRow: ITabList = (...props) => (
    <div style={ROW_BASE} role="row">{props[0].children.map(toCell)}</div>
);

const AdminTableRowStriped: ITabList = (...props) => (
    <div style={ROW_STRIPED} role="row">{props[0].children.map(toCell)}</div>
);

export { AdminTableHeader, AdminTableRow, AdminTableRowStriped, StatusPill };
