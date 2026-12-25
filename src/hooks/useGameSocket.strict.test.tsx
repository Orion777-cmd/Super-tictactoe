// @vitest-environment jsdom
import { StrictMode } from "react";
import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useGameSocket } from "./useGameSocket";

// A WebSocket stand-in whose close() fires onclose asynchronously, the way a
// browser does.
class FakeSocket {
  static OPEN = 1;
  static instances: FakeSocket[] = [];
  readyState = 0;
  sent: string[] = [];
  onopen: (() => void) | null = null;
  onclose: ((e: { code: number; reason: string }) => void) | null = null;
  onmessage: ((e: { data: string }) => void) | null = null;
  constructor(public url: string) {
    FakeSocket.instances.push(this);
  }
  send(data: string) {
    this.sent.push(data);
  }
  close() {
    this.readyState = 3;
    setTimeout(() => this.onclose?.({ code: 1005, reason: "" }), 0);
  }
  open() {
    this.readyState = 1;
    this.onopen?.();
  }
}

describe("useGameSocket under StrictMode", () => {
  afterEach(() => {
    FakeSocket.instances = [];
    vi.unstubAllGlobals();
  });

  it("keeps sending on the live socket after the stale one closes", async () => {
    vi.stubGlobal("WebSocket", FakeSocket);
    const { result } = renderHook(() => useGameSocket("ABC234", "tok"), {
      wrapper: StrictMode,
    });

    // StrictMode mounted twice: the first socket was closed, the second is live.
    expect(FakeSocket.instances).toHaveLength(2);
    const live = FakeSocket.instances[1];
    act(() => live.open());

    // Let the stale socket's onclose run.
    await act(() => new Promise((r) => setTimeout(r, 10)));

    act(() => result.current.move(4, 2));
    expect(live.sent).toEqual([JSON.stringify({ type: "move", board: 4, cell: 2 })]);
    expect(result.current.connection).toBe("open");
  });
});
