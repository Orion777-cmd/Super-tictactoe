import { describe, expect, it } from "vitest";
import { parseRoomCode, socketURL } from "./server";

describe("parseRoomCode", () => {
  it("accepts a bare code in any case", () => {
    expect(parseRoomCode("  abc234 ")).toBe("ABC234");
  });

  it("extracts the code from an invite link", () => {
    expect(parseRoomCode("https://example.com/join-room/abc234")).toBe("ABC234");
    expect(parseRoomCode("https://example.com/game/ABC234/")).toBe("ABC234");
  });
});

describe("socketURL", () => {
  it("builds a ws URL with the room and token", () => {
    const url = new URL(socketURL("ABC234", "secret"));
    expect(url.protocol).toBe("ws:");
    expect(url.pathname).toBe("/ws");
    expect(url.searchParams.get("room")).toBe("ABC234");
    expect(url.searchParams.get("token")).toBe("secret");
  });

  it("leaves out the token for spectators", () => {
    expect(new URL(socketURL("ABC234")).searchParams.has("token")).toBe(false);
  });
});
