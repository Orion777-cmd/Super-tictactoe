import { Difficulty, Mode, Ticket } from "../types/protocol";

const SERVER_URL = (
  import.meta.env.VITE_SERVER_URL || "http://localhost:8080"
).replace(/\/$/, "");

async function post<T>(path: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${SERVER_URL}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("Can't reach the game server. Is it running?");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export async function createRoom(
  mode: Mode,
  name: string,
  difficulty?: Difficulty
): Promise<Ticket> {
  const ticket = await post<Ticket>("/api/rooms", { mode, name, difficulty });
  saveTicket(ticket);
  return ticket;
}

export async function joinRoom(roomId: string, name: string): Promise<Ticket> {
  const ticket = await post<Ticket>(
    `/api/rooms/${encodeURIComponent(roomId)}/join`,
    { name }
  );
  saveTicket(ticket);
  return ticket;
}

export interface BotRecord {
  humanWins: number;
  botWins: number;
  draws: number;
}

export interface ServerStats {
  since: string;
  gamesStarted: number;
  gamesFinished: number;
  pvpGames: number;
  movesPlayed: number;
  roomsOpen: number;
  vsBot: Record<Difficulty, BotRecord>;
}

// getStats returns game statistics, or null if the server can't be reached.
export async function getStats(): Promise<ServerStats | null> {
  try {
    const res = await fetch(`${SERVER_URL}/api/stats`);
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

// roomExists reports whether the server knows the room. It returns true when
// the server can't be reached, so the socket's reconnect loop handles that.
export async function roomExists(roomId: string): Promise<boolean> {
  try {
    const res = await fetch(
      `${SERVER_URL}/api/rooms/${encodeURIComponent(roomId)}`
    );
    return res.status !== 404;
  } catch {
    return true;
  }
}

export function socketURL(roomId: string, token?: string): string {
  const url = new URL(`${SERVER_URL}/ws`);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  url.searchParams.set("room", roomId);
  if (token) url.searchParams.set("token", token);
  return url.toString();
}

// Room codes are six characters; accept a bare code or a pasted link.
export function parseRoomCode(input: string): string {
  const value = input.trim();
  let code = value;
  try {
    const parts = new URL(value).pathname.split("/").filter(Boolean);
    code = parts[parts.length - 1] ?? "";
  } catch {
    // not a URL: use the input as typed
  }
  return code.toUpperCase();
}

// Seat tokens live in localStorage so a refresh, or reopening the tab,
// reconnects you to your seat instead of making you a spectator.
const ticketKey = (roomId: string) => `sttt:ticket:${roomId}`;

function saveTicket(ticket: Ticket) {
  if (!ticket.token) return;
  try {
    localStorage.setItem(ticketKey(ticket.roomId), ticket.token);
  } catch {
    // storage unavailable (private mode): the seat lasts for this tab only
  }
}

export function loadToken(roomId: string): string | undefined {
  try {
    return localStorage.getItem(ticketKey(roomId)) ?? undefined;
  } catch {
    return undefined;
  }
}

const NAME_KEY = "sttt:name";

export function loadName(): string {
  try {
    return localStorage.getItem(NAME_KEY) ?? "";
  } catch {
    return "";
  }
}

export function saveName(name: string) {
  try {
    localStorage.setItem(NAME_KEY, name.trim());
  } catch {
    // ignore
  }
}
