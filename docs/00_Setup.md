Setup
=====


Configure every machine once after installing. All settings go in one
`KEY=value` file named `.env` in the config directory:  

| Platform      | Config directory   |
|---------------|--------------------|
| macOS / Linux | `~/.config/tcopy/` |
| Windows       | `%APPDATA%\tcopy\` |

`tcopy info` prints the path actually in use.  

On macOS and Linux, create it from [.env.example](../.env.example) by running
this in the checkout:  

```
./setup.sh
```

An existing `.env` is never overwritten. On Windows, copy the file yourself, in
cmd:  

```
mkdir "%APPDATA%\tcopy"
copy .env.example "%APPDATA%\tcopy\.env"
```

Then edit the copy. The comments in it explain every setting; the sections below
show the ones each mode needs.  

Pick one mode and use it on all machines:  

- **Storage mode** — the machines share a synced or network folder.  
- **Server mode** — the machines can all reach one server.  

See [05_Modes.md](05_Modes.md) for how they differ.  


Storage mode
------------

On every machine, `.env`, with the path of the shared folder on that machine:  

```
MODE=storage
STORAGE_PATH=/Users/me/Dropbox/tcopy
```

On Windows, write the path as is, e.g. `STORAGE_PATH=C:\Users\me\Dropbox\tcopy`.  

Optionally run `tcopy start` to have incoming text put on the system clipboard
automatically. Without it, use `tpaste`.  


Server mode
-----------

On the server, `.env`:  

```
MODE=server
ENVIRONMENT=server
PORT=5460
```

On each client, `.env`, with the address of your server:  

```
MODE=server
ENVIRONMENT=client
SERVER_BASE_URL=http://192.168.1.10:5460
PORT=5461
```

On a client, `PORT` is the local port the client itself listens on. It must
differ from the server's if both run on the same machine.  

Then run `tcopy start`, on the server first and then on each client. To run it
under PM2 instead, see [06_PM2.md](06_PM2.md).  


Check it
--------

`tcopy info` shows the mode, its settings and whether the background process is
running. Then copy on one machine (a client, in server mode):  

```
tcopy hello
```

and run `tpaste` on another. The clipboard there should now contain `hello`.  


Changing settings
-----------------

Edit `.env` again, then run `tcopy restart` if the background process is
running. Every available setting is listed in
[03_Configuration.md](03_Configuration.md).  
