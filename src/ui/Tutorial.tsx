import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Board from "./Board";
import { Cell, nextActive, smallResult } from "../util/rules";
import { BoardResult, GameView } from "../types/protocol";
import { sfx } from "./sound";

interface Sandbox {
  cells: Cell[][];
  boards: BoardResult[];
  active: number;
  turn: "X" | "O";
  last: { board: number; cell: number } | null;
  yourMoves: number;
  log: string;
}

const START: Sandbox = {
  cells: Array.from({ length: 9 }, () => Array(9).fill("")),
  boards: Array(9).fill(""),
  active: -1,
  turn: "X",
  last: null,
  yourMoves: 0,
  log: "You're X. Tap any cell to make your first move.",
};

const GOAL = 4; // moves before the tutorial calls it learned

function play(s: Sandbox, board: number, cell: number): Sandbox {
  const cells = s.cells.map((b) => [...b]);
  cells[board][cell] = s.turn;
  const boards = [...s.boards];
  const captured = boards[board] === "" ? smallResult(cells[board]) : "";
  boards[board] = captured || boards[board];
  const active = nextActive(boards, cell);
  return {
    ...s,
    cells,
    boards,
    active,
    last: { board, cell },
    turn: s.turn === "X" ? "O" : "X",
    yourMoves: s.yourMoves + (s.turn === "X" ? 1 : 0),
  };
}

function describe(s: Sandbox, who: "You" | "The machine", cell: number): string {
  const target =
    s.active === -1
      ? "that board is decided, so the next move can go anywhere"
      : `the next move must be in board B${cell + 1}`;
  return `${who} played cell ${cell + 1}, so ${target}.`;
}

// A practice board on the home page: you play X against a random mover, and
// every move explains where it sends the opponent.
const Tutorial: React.FC = () => {
  const [s, setS] = useState<Sandbox>(START);
  const done = s.yourMoves >= GOAL && s.turn === "X";

  // The machine replies with a random legal move after a short pause.
  useEffect(() => {
    if (s.turn !== "O") return;
    const id = setTimeout(() => {
      const options: [number, number][] = [];
      s.cells.forEach((cells, b) => {
        if (s.boards[b] !== "" || (s.active !== -1 && s.active !== b)) return;
        cells.forEach((c, i) => c === "" && options.push([b, i]));
      });
      if (options.length === 0) return setS(START);
      const [b, c] = options[Math.floor(Math.random() * options.length)];
      const next = play(s, b, c);
      sfx.place("O");
      setS({ ...next, log: describe(next, "The machine", c) + " Your turn." });
    }, 1100);
    return () => clearTimeout(id);
  }, [s]);

  const onCellClick = (board: number, cell: number) => {
    if (s.turn !== "X") return;
    const next = play(s, board, cell);
    sfx.place("X");
    setS({ ...next, log: describe(next, "You", cell) });
  };

  const view: GameView = {
    cells: s.cells,
    boards: s.boards,
    next: s.turn,
    active: s.active,
    result: "",
    last: s.last,
    deadline: null,
  };

  return (
    <div className="tutorial">
      <div className="tutorial-copy">
        <p className="eyebrow">Learn in 30 seconds</p>
        <h2 className="section-title">
          Your move <span className="x">sends</span> them.
        </h2>
        <p className="section-sub">
          Each cell in a small board matches one board on the big grid. Play the
          top-right cell, and your opponent has to play in the top-right board.
          Try it.
        </p>

        <div className="tutorial-console frame">
          <div className="frame-title">
            <span>tutorial.log</span>
            <span>
              {Math.min(s.yourMoves, GOAL)}/{GOAL}
            </span>
          </div>
          <p className="tutorial-log prompt" key={s.log}>
            {s.log}
          </p>
          <div className="tutorial-progress">
            <i style={{ transform: `scaleX(${Math.min(s.yourMoves, GOAL) / GOAL})` }} />
          </div>
        </div>

        <div className="tutorial-actions">
          {done ? (
            <Link to="/create-room?mode=bot" className="btn btn-primary">
              ▶ You've got it. Play the machine
            </Link>
          ) : (
            <span className="tutorial-hint">
              Win three cells in a row inside a board to capture it.
            </span>
          )}
          {s.yourMoves > 0 && (
            <button className="icon-btn" onClick={() => setS(START)}>
              ↺ Reset
            </button>
          )}
        </div>
      </div>

      <div className="tutorial-board">
        <Board
          game={view}
          you="X"
          canMove={s.turn === "X"}
          onCellClick={onCellClick}
        />
      </div>
    </div>
  );
};

export default Tutorial;
