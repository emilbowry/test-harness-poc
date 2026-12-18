import type { IChildrenComponent } from "../react/react.interfaces";
import { DONUT_BOX, DONUT_MID, DONUT_RADIUS } from "./donut-chart.consts";
import type { IDonutSlice } from "./donut-chart.interfaces";
import { DONUT } from "./donut-chart.styles";

const Donut: IChildrenComponent = (...props) => (
    <svg viewBox={DONUT_BOX} style={DONUT}>
        {props[0].children}
    </svg>
);

const DonutSlice: IDonutSlice = (...props) => (
    <circle
        cx={DONUT_MID}
        cy={DONUT_MID}
        r={DONUT_RADIUS}
        style={props[0].style}
    />
);

export { Donut, DonutSlice };
