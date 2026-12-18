import type {
    IProcessBoundary,
    TCell,
    TEffectResult,
    TEffectSink,
    TTruth,
} from "../../shared/contracts/contracts.js";
import type { TDeviceConfig } from "../../main/settings/settings.types.js";
import type { TFtpServerState } from "../ftp-server/ftp-server.types.js";
import type { ISshServer } from "../server/server.interfaces.js";
import type { TServerState } from "../server/server.types.js";

type TFixtureModes = ["both", "sftp", "ftp"];

type TFixtureMode = TFixtureModes[number];

type TFixtureSyntax = [""];

type TFixtureArgument = IProcessBoundary["argv"][number];

type TFixtureCredentials = [
    "collector",
    "loopback-test-password",
];

type TModeWire<A extends string> = [TFixtureMode, A];

type TModeOf = <A extends string>(...argument: TCell<A>) => TModeWire<A>;

type TFixtureDeps = [TFixtureMode, string];

type TDeviceModeInput = [TFixtureMode, TDeviceConfig];

type TDeviceModeProbe = (...input: TDeviceModeInput) => TTruth;

type TStartConfiguredDevice = TEffectSink<
    TFixtureDeps,
    TCell<TDeviceConfig>
>;

type TDeviceSink<D extends TFixtureDeps> = <C extends TDeviceConfig>(
    ...device: TCell<C>
) => TEffectResult<D, TCell<C>>;

type TDeviceSinkFor = <D extends TFixtureDeps>(
    ...deps: D
) => TDeviceSink<D>;

type TStartedDeps = [TDeviceConfig, string];

type TSftpStarted<D extends TStartedDeps> = <S extends TServerState>(
    ...server: TCell<S>
) => TEffectResult<D, TCell<S>>;

type TSftpStartedFor = <D extends TStartedDeps>(
    ...deps: D
) => TSftpStarted<D>;

type TFtpStarted<D extends TStartedDeps> = <S extends TFtpServerState>(
    ...server: TCell<S>
) => TEffectResult<D, TCell<S>>;

type TFtpStartedFor = <D extends TStartedDeps>(
    ...deps: D
) => TFtpStarted<D>;

type TFixtureAddress = `${string}:${number}`;

type TListeningMessage = "Loopback fixture listening:";

type TServerAddress = ReturnType<ISshServer["address"]>;

export type {
    TDeviceModeInput,
    TDeviceModeProbe,
    TDeviceSink,
    TDeviceSinkFor,
    TFtpStarted,
    TFtpStartedFor,
    TFixtureAddress,
    TFixtureArgument,
    TFixtureCredentials,
    TFixtureDeps,
    TFixtureMode,
    TFixtureModes,
    TFixtureSyntax,
    TListeningMessage,
    TModeOf,
    TModeWire,
    TServerAddress,
    TStartConfiguredDevice,
    TStartedDeps,
    TSftpStarted,
    TSftpStartedFor,
};
