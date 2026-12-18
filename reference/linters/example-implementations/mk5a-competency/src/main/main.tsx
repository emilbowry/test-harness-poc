import { createRoot } from "react-dom/client";

import { App } from "../app/app";
import type { TRoot } from "./main.types";

const el: TRoot = document.getElementById("root");

if (el !== null) {
    createRoot(el).render(<App />);
}
