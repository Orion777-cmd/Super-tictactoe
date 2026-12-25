# Super Tic-Tac-Toe

Real-time multiplayer **ultimate tic-tac-toe**: nine boards inside one big board, where every move decides which board your opponent plays next.

> **Live demo temporarily offline** while the backend is rebuilt as a Go game server.

<!-- TODO: add a screenshot or GIF of a game in progress -->
<!-- ![Gameplay](docs/gameplay.gif) -->

## Features

- **Online multiplayer:** create a room, share the code, and play in real time
- **In-game chat** between players
- **Achievements, game history, and a leaderboard**
- **Turn timeouts and rematches**
- **Connection status and error recovery** for dropped connections
- **Interactive tutorial** for first-time players
- Avatars (DiceBear), switchable themes, and background music

## Tech stack

- **Frontend:** React 18, TypeScript, Vite, React Router, Tailwind CSS
- **Backend:** Supabase (auth, Postgres, realtime subscriptions)
- **Hosting:** Vercel

## Running locally

```bash
git clone https://github.com/Orion777-cmd/Super-tictactoe.git
cd Super-tictactoe
npm install
cp .env.example .env   # fill in VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
npm run dev
```

Apply the SQL migrations in `supabase/migrations/` to your Supabase project before starting a game.

## Project structure

```
src/
├── components/   # UI pieces: board, cells, chat, tutorial, notifications
├── pages/        # Home, dashboard, create/join room, game, leaderboard, achievements
├── hooks/        # Game state, chat, timeouts, connection status, achievements
├── supabase/     # Supabase client and game API
└── util(s)/      # Winner detection and move validation
```
