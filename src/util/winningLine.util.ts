export interface WinningLine {
  type: "row" | "column" | "diagonal";
  index: number;
  cells: number[];
}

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

// Finds three X's or three O's in a row on a 3x3 grid. Other values
// (empty, "draw") never form a line.
export const getWinningLine = (board: string[]): WinningLine | null => {
  for (let i = 0; i < LINES.length; i++) {
    const [a, b, c] = LINES[i];
    const v = board[a];
    if ((v === "X" || v === "O") && v === board[b] && v === board[c]) {
      const type = i < 3 ? "row" : i < 6 ? "column" : "diagonal";
      const index = i < 3 ? i : i < 6 ? i - 3 : i - 6;
      return { type, index, cells: [a, b, c] };
    }
  }
  return null;
};

// The winning line on the big board, made of won small boards.
export const getMainWinningLine = (boards: string[]): WinningLine | null =>
  getWinningLine(boards);
