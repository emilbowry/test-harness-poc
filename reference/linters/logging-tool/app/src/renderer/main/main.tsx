import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "../app/app.js";
import type { IReactRoot } from "../../ui-library/react/react.interfaces.js";
import type { TMaybeRoot } from "./main.types.js";

const rootElement: TMaybeRoot = document.getElementById("root");

if (rootElement !== null) {
    const root: IReactRoot = createRoot(rootElement);
    root.render(
        <StrictMode>
            <App />
        </StrictMode>,
    );
}
