import Glyph from "./Glyph";
import { GameView, Mark } from "../types/protocol";
import { getMainWinningLine, getWinningLine } from "../util/winningLine.util";
import "./board.css";

interface BoardProps {
  game: GameView;
  you: Mark; // whose ghost preview to show on hover
  canMove: boolean;
  onCellClick: (board: number, cell: number) => void;
}

// Line endpoints in a 0-100 box for a WinningLine on a 3x3 grid.
function lineCoords(type: string, index: number) {
  const at = (i: number) => 16.67 + i * 33.33;
  if (type === "row") return [6, at(index), 94, at(index)];
  if (type === "column") return [at(index), 6, at(index), 94];
  return index === 0 ? [6, 6, 94, 94] : [94, 6, 6, 94];
}

const Board: React.FC<BoardProps> = ({ game, you, canMove, onCellClick }) => {
  const playing = game.result === "";
  const won = game.result === "X" || game.result === "O";
  const mainLine = won ? getMainWinningLine(game.boards) : null;

  return (
    <div
      className={`board ${playing && canMove ? "is-live" : ""} ${
        won ? "is-over" : ""
      }`}
      data-next={game.next}
    >
      {game.cells.map((cells, b) => {
        const result = game.boards[b];
        const open = result === "";
        const playable =
          playing && canMove && open && (game.active === -1 || game.active === b);
        const forced = playing && open && game.active === b;
        const subLine =
          result === "X" || result === "O" ? getWinningLine(cells) : null;

        return (
          <div
            key={b}
            className={[
              "sub",
              playable && "is-playable",
              forced && "is-forced",
              playing && open && !playable && "is-dim",
              result && `is-${result}`,
            ]
              .filter(Boolean)
              .join(" ")}
          >
            <span className="sub-label">B{b + 1}</span>
            {playable && <span className="sub-scan" aria-hidden="true" />}
            {cells.map((cell, c) => {
              const isLast = game.last?.board === b && game.last.cell === c;
              const empty = cell === "";
              return (
                <button
                  key={c}
                  className={`cell ${isLast ? "is-last" : ""}`}
                  disabled={!empty || !playable}
                  onClick={() => onCellClick(b, c)}
                  aria-label={`Board ${b + 1}, cell ${c + 1}${
                    empty ? "" : `: ${cell}`
                  }`}
                >
                  {cell ? (
                    <Glyph mark={cell} />
                  ) : (
                    playable &&
                    (you === "X" || you === "O") && (
                      <Glyph mark={you} className="ghost" />
                    )
                  )}
                </button>
              );
            })}
            {subLine && (
              <svg className="sub-line" viewBox="0 0 100 100" aria-hidden="true">
                <line
                  {...(() => {
                    const [x1, y1, x2, y2] = lineCoords(subLine.type, subLine.index);
                    return { x1, y1, x2, y2 };
                  })()}
                  pathLength={1}
                />
              </svg>
            )}
            {result && (
              <div className="captured">
                {result === "draw" ? (
                  <span className="captured-null">NULL</span>
                ) : (
                  <Glyph mark={result} />
                )}
              </div>
            )}
          </div>
        );
      })}

      {mainLine && (
        <svg
          className={`main-line main-line-${game.result}`}
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <line
            {...(() => {
              const [x1, y1, x2, y2] = lineCoords(mainLine.type, mainLine.index);
              return { x1, y1, x2, y2 };
            })()}
            pathLength={1}
          />
        </svg>
      )}
    </div>
  );
};

export default Board;
