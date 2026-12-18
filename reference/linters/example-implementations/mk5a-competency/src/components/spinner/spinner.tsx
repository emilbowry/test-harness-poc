import type { IChildrenComponent } from "../react/react.interfaces";
import { SPINNER_KEYFRAMES } from "./spinner.consts";
import { SPINNER_LG, SPINNER_MD, SPINNER_SM } from "./spinner.styles";

const SpinnerSmall: IChildrenComponent = (...props) => (
    <div
        role="status"
        aria-label="Loading"
        className="spn"
        style={SPINNER_SM}
    >
        <style>{SPINNER_KEYFRAMES}</style>
        {props[0].children}
    </div>
);

const Spinner: IChildrenComponent = (...props) => (
    <div
        role="status"
        aria-label="Loading"
        className="spn"
        style={SPINNER_MD}
    >
        <style>{SPINNER_KEYFRAMES}</style>
        {props[0].children}
    </div>
);

const SpinnerLarge: IChildrenComponent = (...props) => (
    <div
        role="status"
        aria-label="Loading"
        className="spn"
        style={SPINNER_LG}
    >
        <style>{SPINNER_KEYFRAMES}</style>
        {props[0].children}
    </div>
);

export { Spinner, SpinnerLarge, SpinnerSmall };
