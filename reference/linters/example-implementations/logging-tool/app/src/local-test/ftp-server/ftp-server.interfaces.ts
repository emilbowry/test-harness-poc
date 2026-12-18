import type {
    AddressInfo,
    Server as NetworkServer,
} from "node:net";

interface IFtpAddress extends AddressInfo {}

interface INetworkServer extends NetworkServer {}

export type {
    IFtpAddress,
    INetworkServer,
};
