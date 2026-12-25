# Super Tic-Tac-Toe game server

An authoritative game server in Go. Clients send moves over a WebSocket and
the server checks each one against the rules, keeps the official game state,
and broadcasts it to both players and any spectators. A client can't put the
board into a state the rules don't allow.

## Features

- **Server-side rules** for ultimate tic-tac-toe, including the "sent to a decided board" free move and early draw detection
- **Computer opponent** using Monte Carlo tree search, at three difficulties (about 5 ms, 0.2 s and 2 s per move)
- **Rooms** with short shareable codes, reconnect tokens that survive refreshes and dropped connections, and unlimited spectators
- **Turn timer** in PvP games: run out of time and you forfeit
- **Chat** and **rematches** (players swap sides each game)
- Idle rooms are cleaned up automatically

## API

| Method | Path | Body | Returns |
|---|---|---|---|
| `POST` | `/api/rooms` | `{"mode":"pvp"\|"bot","difficulty":"easy"\|"medium"\|"hard","name":"Ann"}` | `{"roomId","token","seat"}` |
| `POST` | `/api/rooms/{id}/join` | `{"name":"Ben"}` | a ticket, with an empty seat for spectators |
| `GET` | `/api/rooms/{id}` | | room summary |
| `GET` | `/ws?room={id}&token={token}` | | WebSocket; leave out the token to spectate |
| `GET` | `/healthz` | | `{"ok":true,"rooms":n}` |

Over the socket, clients send `{"type":"move","board":4,"cell":2}`,
`{"type":"chat","text":"gg"}` or `{"type":"rematch"}`. The server sends
`state` messages with the full board after every change, `chat` messages, and
`error` messages when a request is rejected.

## Running

```bash
go run ./cmd/server          # listens on :8080
go test ./...
docker build -t super-tictactoe-server .
```

| Variable | Default | |
|---|---|---|
| `PORT` | `8080` | |
| `ALLOWED_ORIGINS` | `localhost:5173` | comma-separated, e.g. `localhost:5173,*.vercel.app` |
| `TURN_TIMEOUT` | `60s` | `0` disables the PvP turn timer |
| `IDLE_TIMEOUT` | `30m` | |
| `LOG_LEVEL` | `info` | |

## Layout

```
cmd/server/        entry point and configuration
internal/game/     rules: moves, small-board and whole-game results
internal/bot/      Monte Carlo tree search opponent
internal/room/     rooms, seats, timers, chat, broadcasting
internal/server/   HTTP API and WebSocket transport
```
