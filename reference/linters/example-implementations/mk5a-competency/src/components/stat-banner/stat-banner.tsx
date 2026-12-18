import type { IChildrenComponent } from "../react/react.interfaces";
import { KPI_LABEL } from "./stat-banner.consts";
import {
    BANNER,
    CARD,
    CARD_BODY,
    CARD_LABEL,
    CARD_RULE,
    CARD_SUB,
    CARD_VALUE,
} from "./stat-banner.styles";

const StatBanner: IChildrenComponent = (...props) => (
    <div style={BANNER} aria-label={KPI_LABEL}>
        {props[0].children}
    </div>
);

const StatCard: IChildrenComponent = (...props) => (
    <div style={CARD}>
        <span style={CARD_RULE} />
        <div style={CARD_BODY}>{props[0].children}</div>
    </div>
);

const CardLabel: IChildrenComponent = (...props) => (
    <span style={CARD_LABEL}>{props[0].children}</span>
);

const CardValue: IChildrenComponent = (...props) => (
    <span style={CARD_VALUE}>{props[0].children}</span>
);

const CardSub: IChildrenComponent = (...props) => (
    <span style={CARD_SUB}>{props[0].children}</span>
);

export { CardLabel, CardSub, CardValue, StatBanner, StatCard };
