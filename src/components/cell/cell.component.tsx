import "./cell.styles.css";
import { Mark } from "../../types/protocol";

interface CellProps {
  value: Mark;
  isLast: boolean;
  onClick: () => void;
  disabled: boolean;
}

const Cell: React.FC<CellProps> = ({ value, isLast, onClick, disabled }) => {
  const handleClick = () => {
    if (!disabled) {
      onClick();
    }
  };

  return (
    <div
      className={`cell-container ${isLast ? "last-move" : ""}`}
      onClick={handleClick}
    >
      {value && <div className={`render-${value}`}></div>}
    </div>
  );
};

export default Cell;
