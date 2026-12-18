import { app, BrowserWindow, Menu } from "electron";
import { startWebServer } from "../web/web.js";
import type { TWebServer } from "../web/web.types.js";
import {
    WINDOW_HEIGHT, WINDOW_MIN_HEIGHT, WINDOW_MIN_WIDTH, WINDOW_WIDTH,
} from "./electron.consts.js";

let running: TWebServer | undefined;

const createWindow = () => {
    if (running === undefined) return;
    const window = new BrowserWindow({
        width: WINDOW_WIDTH,
        height: WINDOW_HEIGHT,
        minWidth: WINDOW_MIN_WIDTH,
        minHeight: WINDOW_MIN_HEIGHT,
        webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
    });
    const origin = running[1];
    window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    window.webContents.on("will-navigate", (event, destination) => {
        if (new URL(destination).origin !== origin) event.preventDefault();
    });
    window.loadURL(origin);
};

const ready = async () => {
    Menu.setApplicationMenu(null);
    running = await startWebServer(0);
    createWindow();
};
const activate = () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
};
const quit = () => {
    if (process.platform !== "darwin") app.quit();
};
const close = () => running?.[2]();
const failed = (error: unknown) => {
    console.error(error);
    app.quit();
};
app.on("window-all-closed", quit);
app.on("activate", activate);
app.on("before-quit", close);
app.whenReady().then(ready).catch(failed);
