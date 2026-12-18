import type {
    TFtpCommands,
    TFtpEvents,
    TFtpListingParts,
    TFtpResponses,
    TFtpSyntax,
} from "./ftp-server.types.js";

const FTP_COMMANDS: TFtpCommands = [
    "USER",
    "PASS",
    "FEAT",
    "TYPE",
    "STRU",
    "OPTS",
    "SYST",
    "PWD",
    "CWD",
    "CDUP",
    "EPSV",
    "LIST",
    "RETR",
    "SIZE",
    "QUIT",
];

const FTP_EVENTS: TFtpEvents = ["connection", "data", "error"];

const FTP_SYNTAX: TFtpSyntax = ["\r\n", "", " ", "utf8", "-a"];

const FTP_RESPONSES: TFtpResponses = [
    "220 Local test FTP ready\r\n",
    "331 Password required\r\n",
    "530 Invalid credentials\r\n",
    "230 Logged in\r\n",
    "211-Features\r\n EPSV\r\n SIZE\r\n UTF8\r\n211 End\r\n",
    "200 OK\r\n",
    "215 UNIX Type: L8\r\n",
    "550 Not available\r\n",
    "150 Opening data connection\r\n",
    "226 Transfer complete\r\n",
    "221 Goodbye\r\n",
    "502 Command not implemented\r\n",
];

const FTP_LISTING_PARTS: TFtpListingParts = [
    "r--r--r-- 1 test test",
    "Jan 1 00:00",
    "229 Entering Extended Passive Mode (|||",
    "|)\r\n",
];

export {
    FTP_COMMANDS,
    FTP_EVENTS,
    FTP_LISTING_PARTS,
    FTP_RESPONSES,
    FTP_SYNTAX,
};
