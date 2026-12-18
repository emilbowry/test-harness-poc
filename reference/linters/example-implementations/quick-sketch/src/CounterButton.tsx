import type { ICounterButton } from "./counter-button.interfaces";

const CounterButton: ICounterButton = (...props) => (
    <button type="button" onClick={props[0].onClick}>
        {props[0].children}
    </button>
);

export { CounterButton };
