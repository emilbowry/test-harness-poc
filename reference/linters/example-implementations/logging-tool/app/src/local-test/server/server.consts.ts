import type {
    TMillisecondsPerSecond,
} from "../../shared/contracts/contracts.js";
import type {
    TAuthenticationEvent,
    TBackslash,
    TCloseEvent,
    TCurrentPath,
    TDirectoryKind,
    TDirectoryMarker,
    TFsetstatEvent,
    TFileKind,
    TFileMarker,
    TFour,
    TLstatEvent,
    TListeningEvent,
    TMkdirEvent,
    TNul,
    TOpenDirectoryEvent,
    TOpenEvent,
    TParentPath,
    TReadDirectoryEvent,
    TReadEvent,
    TReadyEvent,
    TRealpathEvent,
    TRemoveEvent,
    TRenameEvent,
    TRmdirEvent,
    TRootPath,
    TSessionEvent,
    TServerCloseEvent,
    TSetstatEvent,
    TSftpEvent,
    TStatEvent,
    TSymlinkEvent,
    TThree,
    TOne,
    TTwo,
    TTwoThousandFortyEight,
    TWriteEvent,
    TZero,
} from "./server.types.js";

const STATUS_OK: TZero = 0;

const STATUS_EOF: TOne = 1;

const STATUS_NO_SUCH_FILE: TTwo = 2;

const STATUS_PERMISSION_DENIED: TThree = 3;

const STATUS_FAILURE: TFour = 4;

const OPEN_READ: TOne = 1;

const HANDLE_LENGTH: TFour = 4;

const HANDLE_OFFSET: TZero = 0;

const INITIAL_HANDLE: TZero = 0;

const EMPTY_LENGTH: TZero = 0;

const MILLISECONDS_PER_SECOND: TMillisecondsPerSecond = 1_000;

const RSA_BITS: TTwoThousandFortyEight = 2_048;

const ROOT_PATH: TRootPath = "/";

const CURRENT_PATH: TCurrentPath = ".";

const PARENT_PATH: TParentPath = "..";

const PATH_SEPARATOR: TRootPath = "/";

const NUL: TNul = "\0";

const BACKSLASH: TBackslash = "\\";

const FILE_KIND: TFileKind = "file";

const DIRECTORY_KIND: TDirectoryKind = "directory";

const FILE_MARKER: TFileMarker = "-";

const DIRECTORY_MARKER: TDirectoryMarker = "d";

const EVENT_AUTHENTICATION: TAuthenticationEvent = "authentication";

const EVENT_READY: TReadyEvent = "ready";

const EVENT_SESSION: TSessionEvent = "session";

const EVENT_SFTP: TSftpEvent = "sftp";

const EVENT_LISTENING: TListeningEvent = "listening";

const EVENT_SERVER_CLOSE: TServerCloseEvent = "close";

const EVENT_STAT: TStatEvent = "STAT";

const EVENT_LSTAT: TLstatEvent = "LSTAT";

const EVENT_REALPATH: TRealpathEvent = "REALPATH";

const EVENT_OPEN: TOpenEvent = "OPEN";

const EVENT_READ: TReadEvent = "READ";

const EVENT_OPENDIR: TOpenDirectoryEvent = "OPENDIR";

const EVENT_READDIR: TReadDirectoryEvent = "READDIR";

const EVENT_WRITE: TWriteEvent = "WRITE";

const EVENT_SETSTAT: TSetstatEvent = "SETSTAT";

const EVENT_FSETSTAT: TFsetstatEvent = "FSETSTAT";

const EVENT_REMOVE: TRemoveEvent = "REMOVE";

const EVENT_RENAME: TRenameEvent = "RENAME";

const EVENT_MKDIR: TMkdirEvent = "MKDIR";

const EVENT_RMDIR: TRmdirEvent = "RMDIR";

const EVENT_SYMLINK: TSymlinkEvent = "SYMLINK";

const EVENT_SFTP_CLOSE: TCloseEvent = "CLOSE";

export {
    BACKSLASH,
    CURRENT_PATH,
    DIRECTORY_MARKER,
    DIRECTORY_KIND,
    EMPTY_LENGTH,
    EVENT_AUTHENTICATION,
    EVENT_FSETSTAT,
    EVENT_LSTAT,
    EVENT_LISTENING,
    EVENT_MKDIR,
    EVENT_OPEN,
    EVENT_OPENDIR,
    EVENT_READ,
    EVENT_READDIR,
    EVENT_READY,
    EVENT_REALPATH,
    EVENT_REMOVE,
    EVENT_RENAME,
    EVENT_RMDIR,
    EVENT_SESSION,
    EVENT_SERVER_CLOSE,
    EVENT_SETSTAT,
    EVENT_SFTP,
    EVENT_SFTP_CLOSE,
    EVENT_STAT,
    EVENT_SYMLINK,
    EVENT_WRITE,
    FILE_KIND,
    FILE_MARKER,
    HANDLE_LENGTH,
    HANDLE_OFFSET,
    INITIAL_HANDLE,
    MILLISECONDS_PER_SECOND,
    NUL,
    OPEN_READ,
    PARENT_PATH,
    PATH_SEPARATOR,
    ROOT_PATH,
    RSA_BITS,
    STATUS_EOF,
    STATUS_FAILURE,
    STATUS_NO_SUCH_FILE,
    STATUS_OK,
    STATUS_PERMISSION_DENIED,
};
