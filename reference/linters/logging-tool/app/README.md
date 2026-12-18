<remote-file-collector>

<overview>

# Remote File Collector Proof of Concept

The React UI runs in either a browser or Electron. Both use the same local HTTP service for authentication, FTP/SFTP transfers, and progress events. Credentials, sockets, and file writes belong to the backend; the UI has no Electron imports or privileged preload API.

</overview>
<configuration>

## Configuration

Edit `config.json` before starting the application. It is a build-time application input, not a file selected through the UI. The root object contains one shared `downloadLocation` and a `devices` array.

- `downloadLocation`: an absolute path or a path relative to the application root.
- `devices[].title`: the label shown on that device's collection button.
- `devices[].connection.protocol`: `sftp` or `ftp`.
- `devices[].connection.ip`: an IP address or hostname.
- `devices[].connection.port`: the remote service port.
- `devices[].connection.user` and `password`: remote credentials.
- `devices[].connection.secure`: whether FTP requests TLS.
- `devices[].paths`: remote paths whose `kind` is `file` or `directory`.

The checked-in config targets the loopback address `127.0.0.1`. The same fields can target an external service without selecting a local-test mode in the application.

</configuration>
<environment>

## Environment

The directory-local flake pins the org-platform branch and its toolchain. `direnv` enters that flake and keeps all project caches beneath `.project-local-home`.

- **Allow the environment after cloning or changing the flake:**

    ```bash
    direnv allow
    ```

</environment>
<run>

## Run

Copy `.env.example` to `.env` and choose `SWR_DEPLOYMENT=web` or `SWR_DEPLOYMENT=electron`. `SWR_WEB_PORT` defaults to `4173`. The local `.env` is ignored by Git; shell environment variables take precedence.

```bash
direnv exec . npm start
```

Explicit overrides are also available:

```bash
direnv exec . npm run start:web
direnv exec . npm run start:electron
```

Both commands build before starting. To reuse an existing build, run `direnv exec . npm run serve`. Web mode serves the app at `http://127.0.0.1:4173`; Electron hosts the same UI and backend on a dynamically allocated loopback port.

The UI signs in, probes configured devices, and offers a **Collect logs** button for each available device. Successful runs create unique directories beneath the backend's `downloadLocation`. Downloads are currently written by the backend, rather than delivered through the browser's download manager.

Test sign-in: `operator` / `operator-test-password` (or `admin` / `admin-test-password`). Start the loopback fixtures below to exercise both protocols.

The partition is:

- `src/shared/api`: UI-facing request and progress contracts.
- `src/renderer/transport`: same-origin HTTP and server-sent event adapter.
- `src/main/collector`: per-session authentication and transfer orchestration.
- `src/main/web`: HTTP host, sessions, static UI, and progress delivery.
- `src/main/electron`: desktop window and lifecycle only.

The standalone web entry has no Electron dependency. A future container can run it and serve the same UI from localhost. Container packaging and egress policy are separate follow-on work.

</run>
<loopback-test>

## Loopback Test

`test-data/input` contains two source directories with different nesting structures. Read-only SFTP and FTP fixtures expose the same tree through `127.0.0.1:2222` and `127.0.0.1:2121`. The operational test downloads through both network clients into `test-data/output`.

- **Start both fixtures for manual Electron testing:**

    ```bash
    npm run fixture
    ```

Keep that command running while `npm start` runs in a second terminal. Press Ctrl-C to stop the fixtures.

- **Start only SFTP, leaving FTP grey and disabled:**

    ```bash
    npm run fixture:sftp
    ```

- **Start only FTP, leaving SFTP grey and disabled:**

    ```bash
    npm run fixture:ftp
    ```

- **Run both loopback transfer checks:**

    ```bash
    npm run test:local
    ```

</loopback-test>
<verification>

## Verification

- **Run the authoritative platform checks:**

    ```bash
    lint
    check
    build
    ```

</verification>
<limitations>

## Proof-of-Concept Limitations

The JSON password and unverified SFTP host key are intentional proof-of-concept choices. A production application should use an operating-system credential vault, verify SFTP host keys or FTPS certificates, add transfer limits and timeouts appropriate to its deployment, and ship through a signed packaging pipeline.

</limitations>
</remote-file-collector>
