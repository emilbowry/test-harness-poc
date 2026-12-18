import type {
    TRingLgPx,
    TRingMdPx,
    TRingSmPx,
    TRoundPercent,
    TSpinnerKeyframes,
} from "./spinner.types";

const SPINNER_KEYFRAMES: TSpinnerKeyframes =
    "@keyframes spn{to{rotate:1turn}}.spn{animation:spn .8s linear infinite}";

const ROUND_PERCENT: TRoundPercent = "50%";

const RING_SM_PX: TRingSmPx = "2px";

const RING_MD_PX: TRingMdPx = "3px";

const RING_LG_PX: TRingLgPx = "5px";

export {
    RING_LG_PX,
    RING_MD_PX,
    RING_SM_PX,
    ROUND_PERCENT,
    SPINNER_KEYFRAMES,
};
