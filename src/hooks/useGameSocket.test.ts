import { describe, expect, it } from "vitest";
import { initialSocketState, socketReducer } from "./useGameSocket";
import { ChatMessage, StateMessage } from "../types/protocol";

const chat = (text: string, at: number): ChatMessage => ({
  type: "chat",
  from: "X",
  name: "Ann",
  text,
  at,
});

describe("socketReducer", () => {
  it("stores the latest state message", () => {
    const msg = { type: "state", roomId: "ABC234" } as StateMessage;
    const next = socketReducer(initialSocketState, {
      kind: "message",
      message: msg,
    });
    expect(next.game).toBe(msg);
  });

  it("appends chat and ignores history replayed on reconnect", () => {
    let s = socketReducer(initialSocketState, {
      kind: "message",
      message: chat("hi", 1),
    });
    s = socketReducer(s, { kind: "message", message: chat("gg", 2) });
    s = socketReducer(s, { kind: "message", message: chat("hi", 1) });
    expect(s.chat.map((m) => m.text)).toEqual(["hi", "gg"]);
  });

  it("gives each error a new id so repeats still show", () => {
    const err = { type: "error" as const, message: "it's not your turn" };
    const a = socketReducer(initialSocketState, { kind: "message", message: err });
    const b = socketReducer(a, { kind: "message", message: err });
    expect(b.error?.message).toBe("it's not your turn");
    expect(b.error?.id).not.toBe(a.error?.id);
  });

  it("tracks the connection state", () => {
    const s = socketReducer(initialSocketState, {
      kind: "connection",
      connection: "reconnecting",
    });
    expect(s.connection).toBe("reconnecting");
  });
});
