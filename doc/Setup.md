# Configure tcopy

Run `tcopy info` on each machine to find its configuration directory. The
default is `~/.config/tcopy/` on macOS and Linux and `%APPDATA%\tcopy\` on
Windows. This command creates any missing configuration files with comments
explaining each setting. Edit the files for your chosen mode on each machine.

## Storage mode

Choose this mode when the machines share a network folder or a synced folder.
On each machine, set the following in `tcopy.env`:

```ini
MODE=storage
```

In `storage.env`, enter the absolute local path to that shared folder.
For example:

```ini
STORAGE_PATH=/Users/me/Shared/tcopy
```

On Windows a path can look like `C:\Users\me\Shared\tcopy`. Use `tcopy start`
if you want the watcher to copy incoming text to the system clipboard.

## Server mode

Choose one machine to run the server. On it and on every client, set the
following in `tcopy.env`:

```ini
MODE=server
```

On the server machine, configure `server.env` and run `tcopy start`:

```ini
ENVIRONMENT=server
PORT=5460
```

On each client, configure `server.env` as below. Replace `server.example`
with the server's reachable hostname or IP address and match its port.
Here `PORT` selects the client's local listening port.

```ini
ENVIRONMENT=client
SERVER_BASE_URL=http://server.example:5460
PORT=5461
```

Run `tcopy start` on each client. If using PM2, optionally set `PM2_NAME` in
`server.env` and follow the [PM2 instructions](../docs/06_PM2.md) to start the process.

## Check the configuration

Run `tcopy info` to check the mode and process status. To test across machines,
run `tcopy hello` on one storage machine or client and `tpaste` on another.
