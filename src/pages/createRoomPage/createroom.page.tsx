import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import "./createroom.styles.css";
import Input from "../../components/input/input.component";
import ToastPopups from "../../components/toast/toast.component";
import Button from "../../components/button/button.component";
import ThemeButton from "../../components/themeButton/themeButton.component";
import { createRoom, loadName, saveName } from "../../api/server";
import { Difficulty, Mode } from "../../types/protocol";

const DIFFICULTIES: { value: Difficulty; label: string; hint: string }[] = [
  { value: "easy", label: "Easy", hint: "Plays fast and loose" },
  { value: "medium", label: "Medium", hint: "A fair challenge" },
  { value: "hard", label: "Hard", hint: "Thinks two seconds a move" },
];

const CreateRoom = () => {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [mode, setMode] = useState<Mode>(
    params.get("mode") === "bot" ? "bot" : "pvp"
  );
  const [difficulty, setDifficulty] = useState<Difficulty>("medium");
  const [name, setName] = useState(loadName);
  const [loading, setLoading] = useState(false);
  const [toastMsg, setToastMsg] = useState("");
  const [toast, setToast] = useState(false);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setToast(true);
    setTimeout(() => setToast(false), 3000);
  };

  const handleCreate = async () => {
    setLoading(true);
    try {
      saveName(name);
      const ticket = await createRoom(
        mode,
        name,
        mode === "bot" ? difficulty : undefined
      );
      navigate(`/game/${ticket.roomId}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to create room");
      setLoading(false);
    }
  };

  return (
    <div className="page-center">
      <div className="createpage-container">
        <div className="theme-button-container">
          <ThemeButton />
        </div>

        <div className="logo-container">
          <img src="/mainLogo.svg" alt="Main Logo" height={120} />
          <h1 className="title">New Game</h1>
        </div>

        <div className="mode-toggle" role="tablist">
          <button
            role="tab"
            aria-selected={mode === "bot"}
            className={mode === "bot" ? "selected" : ""}
            onClick={() => setMode("bot")}
          >
            🤖 vs Computer
          </button>
          <button
            role="tab"
            aria-selected={mode === "pvp"}
            className={mode === "pvp" ? "selected" : ""}
            onClick={() => setMode("pvp")}
          >
            👥 vs a Friend
          </button>
        </div>

        <div className="text-desc">
          <p className="text">
            {mode === "bot"
              ? "Play right now against the computer. You move first as X."
              : "You'll get a link to send to a friend. The game starts when they join."}
          </p>
        </div>

        {mode === "bot" && (
          <div className="difficulty-picker">
            {DIFFICULTIES.map((d) => (
              <button
                key={d.value}
                className={difficulty === d.value ? "selected" : ""}
                onClick={() => setDifficulty(d.value)}
              >
                <strong>{d.label}</strong>
                <span>{d.hint}</span>
              </button>
            ))}
          </div>
        )}

        <div className="input-outer-container">
          <Input
            label="Your name (optional)"
            type="text"
            name="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>

        <div className="optional-container">
          <p>
            Got a room code?{" "}
            <span className="join-link">
              <Link to="/join-room">Join here!</Link>
            </span>
          </p>
        </div>

        <div className="container-button">
          <Button
            label={
              loading
                ? "Creating..."
                : mode === "bot"
                ? "Start Game"
                : "Create Room"
            }
            onClick={handleCreate}
            disabled={loading}
          />
        </div>

        <ToastPopups status="error" toast={toast}>
          {toastMsg}
        </ToastPopups>
      </div>
    </div>
  );
};

export default CreateRoom;
