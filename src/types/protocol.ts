// Messages exchanged with the Go game server (see server/README.md).

export type Mark = "X" | "O" | "";
export type BoardResult = "X" | "O" | "draw" | "";
export type Difficulty = "easy" | "medium" | "hard";
export type Mode = "pvp" | "bot";

export interface Ticket {
  roomId: string;
  token?: string;
  seat: Mark;
}

export interface PlayerView {
  name: string;
  connected: boolean;
  isBot: boolean;
  joined: boolean;
}

export interface GameView {
  cells: Mark[][];
  boards: BoardResult[];
  next: Mark;
  active: number; // -1: any open board
  result: BoardResult;
  last: { board: number; cell: number } | null;
  deadline: number | null; // unix ms when the player to move forfeits
}

export interface StateMessage {
  type: "state";
  roomId: string;
  mode: Mode;
  difficulty?: Difficulty;
  you: Mark;
  players: Record<"X" | "O", PlayerView>;
  game: GameView;
  rematch: Mark[] | null;
  spectators: number;
}

export interface ChatMessage {
  type: "chat";
  from: Mark;
  name: string;
  text: string;
  at: number;
}

export interface ErrorMessage {
  type: "error";
  message: string;
}

export type ServerMessage = StateMessage | ChatMessage | ErrorMessage;

export type ClientMessage =
  | { type: "move"; board: number; cell: number }
  | { type: "chat"; text: string }
  | { type: "rematch" };
