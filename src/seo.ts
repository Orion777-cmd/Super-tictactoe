// Page titles and descriptions, shared by the browser (usePageMeta) and the
// build-time pre-renderer (scripts/prerender.mjs).

export const SITE_URL = "https://super-tictactoe-nine.vercel.app";

export interface PageMeta {
  title: string;
  description: string;
  index: boolean; // false: ask search engines not to list the page
}

export const PAGES: Record<string, PageMeta> = {
  "/": {
    title: "Super Tic-Tac-Toe: Play Ultimate Tic-Tac-Toe Online vs AI or Friends",
    description:
      "Play ultimate tic-tac-toe free in your browser. Challenge a Monte Carlo tree search AI at three difficulties or play a friend in real time. No sign-up.",
    index: true,
  },
  "/how-to-play": {
    title: "How to Play Ultimate Tic-Tac-Toe: Rules, Strategy and Tips",
    description:
      "Learn ultimate tic-tac-toe in two minutes: the rules, how sending works, what happens on a captured board, and strategy tips to beat friends and the AI.",
    index: true,
  },
  "/create-room": {
    title: "New Game · Super Tic-Tac-Toe",
    description: "Start a game of ultimate tic-tac-toe against the AI or a friend.",
    index: false,
  },
  "/join-room": {
    title: "Join a Game · Super Tic-Tac-Toe",
    description: "Join a friend's game of ultimate tic-tac-toe with a room code.",
    index: false,
  },
  "/game": {
    title: "Game in Progress · Super Tic-Tac-Toe",
    description: "A live game of ultimate tic-tac-toe.",
    index: false,
  },
};
