import { RING_SM_PX } from "../spinner/spinner.consts";
import type {
    TDiscSize,
    TFutureOpacity,
    TLinkEnd,
    TLinkStart,
    TLinkTop,
    TNextLabel,
} from "./wizard.types";

const NEXT_LABEL: TNextLabel = "Next";

const FUTURE_OPACITY: TFutureOpacity = 0.55;

const DISC_SIZE: TDiscSize = "1.75rem";

const LINK_TOP: TLinkTop = `calc((${DISC_SIZE} - ${RING_SM_PX}) / 2)`;

const LINK_START: TLinkStart = `calc(-50% + ${DISC_SIZE} / 2 + ${RING_SM_PX})`;

const LINK_END: TLinkEnd = `calc(50% + ${DISC_SIZE} / 2 + ${RING_SM_PX})`;

export {
    DISC_SIZE,
    FUTURE_OPACITY,
    LINK_END,
    LINK_START,
    LINK_TOP,
    NEXT_LABEL,
};
