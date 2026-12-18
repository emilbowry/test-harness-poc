import type {
    KeyPairSyncResult,
    RSAKeyPairOptions,
} from "node:crypto";
import type { Buffer as NodeBuffer } from "node:buffer";
import type {
    PathLike,
    Stats,
} from "node:fs";
import type {
    AcceptConnection,
    AcceptSftpConnection,
    Attributes,
    AuthContextBase,
    ClientInfo,
    Connection,
    FileEntry,
    PasswordAuthContext,
    Server,
    ServerConfig,
    Session,
    SFTPWrapper,
} from "ssh2";

interface IFileStats extends Stats {}

interface INodeBuffer extends NodeBuffer {}

interface IRealpathSync extends Function {
    (path: PathLike): string;
}

interface ISshAttributes<S extends Stats> extends Attributes {
    mode: S["mode"];
    uid: S["uid"];
    gid: S["gid"];
    size: S["size"];
}

interface ISshFileEntry<
    N extends string,
    S extends Stats,
> extends FileEntry {
    filename: N;
    attrs: ISshAttributes<S>;
}

interface ISshServerConfig<K extends string> extends ServerConfig {
    hostKeys: Array<K>;
}

interface ISshServer extends Server {}

interface ISshConnection extends Connection {}

interface ISshClientInfo extends ClientInfo {}

interface ISshSession extends Session {}

interface ISftpWrapper extends SFTPWrapper {}

interface IAuthContext extends AuthContextBase {}

interface IPasswordContext extends PasswordAuthContext {}

interface ISessionAccept extends AcceptConnection<ISshSession> {}

interface ISftpAccept extends AcceptSftpConnection {}

interface IRsaOptions extends RSAKeyPairOptions<"pem", "pem"> {}

interface IKeyPair extends KeyPairSyncResult<string, string> {}

export type {
    IAuthContext,
    IFileStats,
    IKeyPair,
    INodeBuffer,
    IPasswordContext,
    IRealpathSync,
    IRsaOptions,
    ISessionAccept,
    ISftpAccept,
    ISftpWrapper,
    ISshAttributes,
    ISshClientInfo,
    ISshConnection,
    ISshFileEntry,
    ISshServer,
    ISshServerConfig,
    ISshSession,
};
