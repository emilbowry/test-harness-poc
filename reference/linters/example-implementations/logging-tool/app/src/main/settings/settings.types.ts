type TConfigJson = typeof import("../../../config.json");

type TDeviceConfig = TConfigJson["devices"][number];

type TConnectionConfig = TDeviceConfig["connection"];

type TMaybeDevice = TDeviceConfig | null;

type TConfigSource = TDeviceConfig["paths"][number];

type TConfigSources = TDeviceConfig["paths"];

export type {
    TConfigJson,
    TConfigSource,
    TConfigSources,
    TConnectionConfig,
    TDeviceConfig,
    TMaybeDevice,
};
