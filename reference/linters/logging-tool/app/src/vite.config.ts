import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const config: ReturnType<typeof defineConfig> = defineConfig({
    base: "./",
    plugins: [react()],
    build: {
        outDir: "dist/renderer",
        emptyOutDir: false,
    },
});

export { config as default };
