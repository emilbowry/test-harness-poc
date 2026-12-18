import { useEffect, useState } from "react";

import type { IChildrenComponent } from "./react.interfaces";
import type {
    IAsyncPromise,
    IAsyncResponse,
} from "./text-view.interfaces";
import type {
    TFetchText,
    TFetchWire,
    TLoading,
    TMakeLoad,
    TMakeTextPairer,
    TPresentLoading,
    TPresentSettled,
    TReadResponse,
    TTextPairer,
    TTextPresentation,
    TTextState,
    TToFailure,
    TToSuccess,
} from "./text-view.types";

const makeTextPairer: TMakeTextPairer = (...response) => (...text) => [
    text[0],
    response[0],
];

const readResponse: TReadResponse = (...response) => {
    const pairer: TTextPairer<typeof response[0]> = makeTextPairer(
        response[0],
    );
    const text: IAsyncPromise<string> = response[0].text();
    return text.then(pairer);
};

const toSuccess: TToSuccess = (...result) => [
    "success",
    result[0][0],
    result[0][1],
];

const toFailure: TToFailure = (...error) => ["error", error[0]];

const fetchText: TFetchText = (...url) => {
    const response: IAsyncPromise<IAsyncResponse> = fetch(url[0]);
    const text: ReturnType<TReadResponse> = response.then(readResponse);
    const state: IAsyncPromise<TTextState> = text.then(toSuccess, toFailure);
    return [state, url[0]];
};

const makeLoad: TMakeLoad = (...deps) => [
    function () {
        const request: TFetchWire<string> = fetchText(deps[1]);
        request[0].then(deps[0]);
    },
    deps,
];

const presentLoading: TPresentLoading = (...state) => ["loading", state[0]];

const presentSettled: TPresentSettled = (...state) => [
    state[0][0] === "success" ? state[0][1] : state[0][1].message,
    state[0],
];

const loading: TLoading = ["loading", "loading"];

const TextView: IChildrenComponent = (...props) => {
    const [state, setState] = useState<TTextState>(loading);
    const presentation: TTextPresentation = state[0] === "loading"
        ? presentLoading(state)
        : presentSettled(state);
    useEffect(...makeLoad(setState, "/model.txt"));
    return (
        <span>
            {props[0].children}
            {presentation[0]}
        </span>
    );
};

export { TextView, fetchText };
