import type { ILabel } from "../label/label.interfaces";
import type { IChildrenComponent } from "../react/react.interfaces";
import {
    BAR_COUNT,
    BAR_LABEL,
    BAR_ROW,
    BAR_TRACK,
    CHART,
} from "./bar-chart.styles";

const BarChart: IChildrenComponent = (...props) => (
    <div style={CHART}>{props[0].children}</div>
);

const BarRow: IChildrenComponent = (...props) => (
    <div style={BAR_ROW}>{props[0].children}</div>
);

const BarName: IChildrenComponent = (...props) => (
    <span style={BAR_LABEL}>{props[0].children}</span>
);

const BarTrack: IChildrenComponent = (...props) => (
    <span style={BAR_TRACK}>{props[0].children}</span>
);

const BarPiece: ILabel = (...props) => <span style={props[0].style} />;

const BarCount: IChildrenComponent = (...props) => (
    <span style={BAR_COUNT}>{props[0].children}</span>
);

export { BarChart, BarCount, BarName, BarPiece, BarRow, BarTrack };
