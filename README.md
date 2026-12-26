# Super Tic-Tac-Toe

[![License: MIT](https://img.shields.io/badge/license-MIT-00ff9c.svg)](LICENSE)

Real-time **ultimate tic-tac-toe**: nine boards inside one big board, where every move decides which board your opponent plays next. Play a Monte Carlo tree search bot, or send a friend a link. No account needed.

**[▶ super-tictactoe-nine.vercel.app](https://super-tictactoe-nine.vercel.app)**

![Super Tic-Tac-Toe home page: a terminal-style hero next to a live replay of a bot-vs-bot game](docs/screenshot.png)

The frontend is on Vercel and the Go game server runs on [Fly.io](https://fly.io) (`server/fly.toml`).

## Features

- **Computer opponent** at three difficulties, using Monte Carlo tree search
- **Online multiplayer:** create a room, share the link, play in real time
- **Server-authoritative rules:** every move is checked by the server, so nobody can cheat
- **Reconnects automatically:** refresh or drop your connection and you're back in your seat
- **Spectators**, **in-game chat**, **rematches** (sides swap) and a **turn timer**
- **Terminal-style HUD:** digital rain, CRT scanlines, vector-drawn X and O, a live move log, and an animated replay of a real bot-vs-bot game on the home page
- **Interactive tutorial** on the home page that teaches the core rule in four moves
- **Live stats:** the server counts games, moves and how often humans beat each bot difficulty (`GET /api/stats`), shown on the home page
- Optional synthesized sound effects, and full support for reduced-motion settings

## Architecture

```
┌──────────────────────┐    HTTP: create / join room     ┌─────────────────────────┐
│  React + TypeScript  │ ──────────────────────────────▶ │      Go game server     │
│  (Vite, Vercel)      │                                 │        (Fly.io)         │
│                      │ ◀────── WebSocket ────────────▶ │  rules · rooms · timers │
│  sends intents:      │   state after every change,     │  MCTS bot · chat        │
│  move / chat /       │   chat, errors                  │                         │
│  rematch             │                                 │                         │
└──────────────────────┘                                 └─────────────────────────┘
```

The browser never decides what's legal. It sends "I want to play board 4, cell 2", the server checks it against the rules, updates the official state and broadcasts it to both players and any spectators. Seat tokens are stored in `localStorage`, so reconnecting puts you back in your seat. See [`server/README.md`](server/README.md) for the API and protocol.

## Running locally

You need Go 1.24+ and Node.js 18+.

```bash
# 1. Game server (port 8080)
cd server
go run ./cmd/server

# 2. Frontend (port 5173), in another terminal
npm install
cp .env.example .env    # VITE_SERVER_URL=http://localhost:8080
npm run dev
```

Open http://localhost:5173. To test multiplayer, create a room and open the invite link in a second browser or a private window.

## Tests

```bash
cd server && go test ./...   # rules, bot, rooms, WebSocket end-to-end
npm test                     # frontend
```

CI runs both on every push, plus the Go race detector and a Docker build.

## Project structure

```
server/                 Go game server (see server/README.md)
src/
├── api/                HTTP client for the game server, seat tokens
├── hooks/              useGameSocket: WebSocket connection with auto-reconnect
├── ui/                 Board, glyphs, page shell, digital rain, sound, toasts
├── pages/              Home, how to play, create room, join room, game
└── types/protocol.ts   Messages shared with the server
```

## License

[MIT](LICENSE) © 2026 Abiy Biru
