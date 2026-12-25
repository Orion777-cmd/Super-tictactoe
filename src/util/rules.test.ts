import { describe, expect, it } from "vitest";
import { nextActive, smallResult } from "./rules";

describe("smallResult", () => {
  it("finds a line", () => {
    expect(smallResult(["X", "X", "X", "", "", "", "", "", ""])).toBe("X");
    expect(smallResult(["O", "", "", "", "O", "", "", "", "O"])).toBe("O");
  });
  it("calls a full board without a line a draw", () => {
    expect(smallResult(["X", "O", "X", "X", "O", "O", "O", "X", "X"])).toBe("draw");
  });
  it("leaves an open board open", () => {
    expect(smallResult(["X", "", "", "", "", "", "", "", ""])).toBe("");
  });
});

describe("nextActive", () => {
  it("sends the opponent to the matching board", () => {
    expect(nextActive(Array(9).fill(""), 4)).toBe(4);
  });
  it("frees the opponent when that board is decided", () => {
    const boards = ["", "", "", "", "X", "", "", "", ""];
    expect(nextActive(boards, 4)).toBe(-1);
  });
});
