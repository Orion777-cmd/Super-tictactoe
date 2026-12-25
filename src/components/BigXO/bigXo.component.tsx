import "./bigXo.styles.css";
import XO from "../XO/xo.component";
import { BoardResult, GameView } from "../../types/protocol";
import { getMainWinningLine } from "../../util/winningLine.util";

interface BigXOProps {
  game: GameView;
  canMove: boolean; // it's this viewer's turn
  onCellClick: (board: number, cell: number) => void;
}

const BigXO: React.FC<BigXOProps> = ({ game, canMove, onCellClick }) => {
  const won = game.result === "X" || game.result === "O";
  const mainWinningLine = won ? getMainWinningLine(game.boards) : null;

  const renderWinningLine = () => {
    if (!mainWinningLine) return null;
    const { type, index } = mainWinningLine;
    const line = (x1: number, y1: number, x2: number, y2: number) => (
      <line
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke="url(#winningGradient)"
        strokeWidth="8"
        strokeLinecap="round"
        className="winning-line-path"
      />
    );
    const offset = 50 + index * 133.33;
    return (
      <svg
        className="winning-line-svg"
        viewBox="0 0 400 400"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id="winningGradient" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="transparent" />
            <stop offset="20%" stopColor="#ff6b6b" />
            <stop offset="40%" stopColor="#ff4757" />
            <stop offset="50%" stopColor="#ff3742" />
            <stop offset="60%" stopColor="#ff4757" />
            <stop offset="80%" stopColor="#ff6b6b" />
            <stop offset="100%" stopColor="transparent" />
          </linearGradient>
        </defs>
        {type === "row" && line(50, offset, 350, offset)}
        {type === "column" && line(offset, 50, offset, 350)}
        {type === "diagonal" && index === 0 && line(50, 50, 350, 350)}
        {type === "diagonal" && index === 1 && line(350, 50, 50, 350)}
      </svg>
    );
  };

  const playing = game.result === "";

  return (
    <div
      className={`ultimate-container ${mainWinningLine ? "has-winner" : ""} ${
        playing && !canMove ? "disabled" : ""
      }`}
    >
      {game.cells.map((cells, idx) => (
        <XO
          key={idx}
          cells={cells}
          result={game.boards[idx] as BoardResult}
          boardIndex={idx}
          playable={
            playing &&
            canMove &&
            game.boards[idx] === "" &&
            (game.active === -1 || game.active === idx)
          }
          lastCell={game.last?.board === idx ? game.last.cell : -1}
          onCellClick={onCellClick}
        />
      ))}
      {renderWinningLine()}
    </div>
  );
};

export default BigXO;
