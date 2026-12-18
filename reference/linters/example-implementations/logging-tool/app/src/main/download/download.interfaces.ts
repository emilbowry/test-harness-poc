import type {
    MakeDirectoryOptions,
} from "node:fs";
import type {
    Client as BasicClient,
    FileInfo,
    FTPResponse,
} from "basic-ftp";
import type { ProgressInfo } from "basic-ftp/dist/ProgressTracker.js";
import type SftpClient from "ssh2-sftp-client";

interface IFtpClient extends BasicClient {}

interface IFtpResponse extends FTPResponse {}

interface IFtpFileInfo extends FileInfo {}

interface IFtpProgressInfo extends ProgressInfo {}

interface ISftpClient extends SftpClient {}

interface ISftpFileInfo extends SftpClient.FileInfo {}

interface ISftpFileStats extends SftpClient.FileStats {}

interface ISftpTransferOptions extends SftpClient.FastGetTransferOptions {}

interface IClock extends Function {
    (): number;
}

interface IDirectoryOptions extends MakeDirectoryOptions {}

interface IReason extends Error {}

export type {
    IFtpClient,
    IFtpFileInfo,
    IFtpProgressInfo,
    IFtpResponse,
    IClock,
    IDirectoryOptions,
    IReason,
    ISftpClient,
    ISftpFileInfo,
    ISftpFileStats,
    ISftpTransferOptions,
};
