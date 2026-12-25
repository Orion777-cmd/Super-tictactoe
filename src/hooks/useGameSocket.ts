import { useCallback, useEffect, useReducer, useRef } from "react";
import { socketURL } from "../api/server";
import {
  ChatMessage,
  ClientMessage,
  ServerMessage,
  StateMessage,
} from "../types/protocol";

export type ConnectionState = "connecting" | "open" | "reconnecting" | "closed";

export interface SocketState {
  connection: ConnectionState;
  game: StateMessage | null;
  chat: ChatMessage[];
  error: { message: string; id: number } | null;
}

export type SocketEvent =
  | { kind: "connection"; connection: ConnectionState }
  | { kind: "message"; message: ServerMessage };

export const initialSocketState: SocketState = {
  connection: "connecting",
  game: null,
  chat: [],
  error: null,
};

const MAX_CHAT = 100;

export function socketReducer(
  state: SocketState,
  event: SocketEvent
): SocketState {
  if (event.kind === "connection") {
    return { ...state, connection: event.connection };
  }
  const msg = event.message;
  switch (msg.type) {
    case "state":
      return { ...state, game: msg };
    case "chat": {
      // The server replays chat history on every (re)connect: skip repeats.
      const seen = state.chat.some(
        (m) => m.at === msg.at && m.from === msg.from && m.text === msg.text
      );
      if (seen) return state;
      return { ...state, chat: [...state.chat, msg].slice(-MAX_CHAT) };
    }
    case "error":
      return {
        ...state,
        error: { message: msg.message, id: (state.error?.id ?? 0) + 1 },
      };
    default:
      return state;
  }
}

// Reconnect delays in ms; the last one repeats.
const BACKOFF = [500, 1000, 2000, 4000, 8000];

/**
 * Keeps a WebSocket to a room open, reconnecting with backoff when it drops,
 * and exposes the latest game state and chat.
 */
export function useGameSocket(roomId: string, token?: string) {
  const [state, dispatch] = useReducer(socketReducer, initialSocketState);
  const socketRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    let attempt = 0;
    let stopped = false;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;

    const connect = () => {
      dispatch({
        kind: "connection",
        connection: attempt === 0 ? "connecting" : "reconnecting",
      });
      const ws = new WebSocket(socketURL(roomId, token));
      socketRef.current = ws;

      ws.onopen = () => {
        attempt = 0;
        dispatch({ kind: "connection", connection: "open" });
      };
      ws.onmessage = (e) => {
        try {
          dispatch({ kind: "message", message: JSON.parse(e.data) });
        } catch {
          // ignore malformed frames
        }
      };
      ws.onclose = (e) => {
        // Only clear the ref if it still points at this socket: in React's
        // StrictMode a stale socket can close after its replacement opened.
        if (socketRef.current === ws) socketRef.current = null;
        if (stopped) return;
        // 1001 means the room has closed, so retrying won't help. Anything
        // else is probably a network blip: reconnect.
        if (e.code === 1001) {
          dispatch({ kind: "connection", connection: "closed" });
          dispatch({
            kind: "message",
            message: { type: "error", message: e.reason || "This room has closed." },
          });
          return;
        }
        const delay = BACKOFF[Math.min(attempt, BACKOFF.length - 1)];
        attempt++;
        dispatch({ kind: "connection", connection: "reconnecting" });
        retryTimer = setTimeout(connect, delay);
      };
    };

    connect();
    return () => {
      stopped = true;
      clearTimeout(retryTimer);
      const ws = socketRef.current;
      socketRef.current = null;
      ws?.close();
    };
  }, [roomId, token]);

  const send = useCallback((msg: ClientMessage) => {
    const ws = socketRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }, []);

  const move = useCallback(
    (board: number, cell: number) => send({ type: "move", board, cell }),
    [send]
  );
  const sendChat = useCallback(
    (text: string) => send({ type: "chat", text }),
    [send]
  );
  const rematch = useCallback(() => send({ type: "rematch" }), [send]);

  return { ...state, move, sendChat, rematch };
}
