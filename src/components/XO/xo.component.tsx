import Cell from "../cell/cell.component";
import "./xo.styles.css";
import { BoardResult, Mark } from "../../types/protocol";

interface XOProps {
  cells: Mark[];
  result: BoardResult;
  boardIndex: number;
  playable: boolean;
  lastCell: number; // -1 if the last move wasn't on this board
  onCellClick: (board: number, cell: number) => void;
}

const XO: React.FC<XOProps> = ({
  cells,
  result,
  boardIndex,
  playable,
  lastCell,
  onCellClick,
}) => {
  if (result !== "") {
    return (
      <div className="grid-container board-disable">
        <div className={`winner-${result}`}></div>
      </div>
    );
  }

  return (
    <div
      className={`grid-container ${playable ? "board-active" : "board-inactive"}`}
    >
      {cells.map((cell, index) => (
        <Cell
          key={index}
          value={cell}
          isLast={index === lastCell}
          onClick={() => onCellClick(boardIndex, index)}
          disabled={cell !== "" || !playable}
        />
      ))}
    </div>
  );
};

export default XO;
