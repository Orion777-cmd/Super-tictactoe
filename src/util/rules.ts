// Just enough of the rules to run the home page tutorial offline. The Go
// server is the authority for real games.

export type Cell = "X" | "O" | "";

const LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

// smallResult returns "X" or "O" for a won board, "draw" for a full one,
// "" otherwise.
export function smallResult(cells: Cell[]): "X" | "O" | "draw" | "" {
  for (const [a, b, c] of LINES) {
    if (cells[a] && cells[a] === cells[b] && cells[a] === cells[c]) {
      return cells[a] as "X" | "O";
    }
  }
  return cells.every((c) => c !== "") ? "draw" : "";
}

// nextActive is the board the opponent must play in after a move to `cell`:
// that board, unless it's already decided.
export function nextActive(boards: string[], cell: number): number {
  return boards[cell] === "" ? cell : -1;
}
