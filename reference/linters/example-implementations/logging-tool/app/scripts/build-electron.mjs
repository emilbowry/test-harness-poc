import { build } from "esbuild";

const shared = {
  bundle: true,
  sourcemap: true,
  target: "node22",
  logLevel: "info"
};

await Promise.all([
  build({
    ...shared,
    entryPoints: ["src/main/electron/electron.ts"],
    outfile: "dist/main/index.mjs",
    platform: "node",
    format: "esm",
    packages: "external"
  }),
  build({
    ...shared,
    entryPoints: ["src/main/web-entry/web-entry.ts"],
    outfile: "dist/web/index.mjs",
    platform: "node",
    format: "esm",
    packages: "external"
  }),
  build({
    ...shared,
    entryPoints: ["src/local-test/index/index.ts"],
    outfile: "dist/local-test/index.mjs",
    platform: "node",
    format: "esm",
    packages: "external"
  }),
  build({
    ...shared,
    entryPoints: ["src/local-test/fixture/fixture.ts"],
    outfile: "dist/local-test/fixture.mjs",
    platform: "node",
    format: "esm",
    packages: "external"
  })
]);
