import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import Shell from "../ui/Shell";
import Toasts from "../ui/Toasts";
import { useToasts } from "../ui/useToasts";
import { createRoom, loadName, saveName } from "../api/server";
import { Difficulty, Mode } from "../types/protocol";
import { usePageMeta } from "../ui/usePageMeta";
import "./session.css";

const DIFFICULTIES: { value: Difficulty; label: string; hint: string }[] = [
  { value: "easy", label: "Easy", hint: "60 sims / move" },
  { value: "medium", label: "Medium", hint: "3,000 sims / move" },
  { value: "hard", label: "Hard", hint: "30,000 sims / move" },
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
  const toasts = useToasts();
  usePageMeta("/create-room");

  const start = async (e: React.FormEvent) => {
    e.preventDefault();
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
      toasts.push(err instanceof Error ? err.message : "Failed to create room");
      setLoading(false);
    }
  };

  return (
    <Shell rain={0.6}>
      <div className="session">
        <p className="eyebrow">New session</p>
        <h1 className="session-title">
          {mode === "bot" ? (
            <>
              Face the <span className="x">machine</span>
            </>
          ) : (
            <>
              Challenge a <span className="o">human</span>
            </>
          )}
        </h1>

        <form className="frame session-card" onSubmit={start}>
          <div className="frame-title">
            <span>new_session.sh</span>
            <span className="dots">
              <i />
              <i />
              <i />
            </span>
          </div>

          <div className="session-body">
            <div className="field">
              <label>Opponent</label>
              <div className="segmented">
                <button
                  type="button"
                  aria-pressed={mode === "bot"}
                  onClick={() => setMode("bot")}
                >
                  <strong>Machine</strong>
                  <span>Play now, you move first</span>
                </button>
                <button
                  type="button"
                  aria-pressed={mode === "pvp"}
                  onClick={() => setMode("pvp")}
                >
                  <strong>Human</strong>
                  <span>Get a link to share</span>
                </button>
              </div>
            </div>

            {mode === "bot" && (
              <div className="field">
                <label>Difficulty</label>
                <div className="segmented">
                  {DIFFICULTIES.map((d) => (
                    <button
                      key={d.value}
                      type="button"
                      aria-pressed={difficulty === d.value}
                      onClick={() => setDifficulty(d.value)}
                    >
                      <strong>{d.label}</strong>
                      <span>{d.hint}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="field">
              <label htmlFor="name">Callsign (optional)</label>
              <div className="input">
                <input
                  id="name"
                  value={name}
                  maxLength={24}
                  placeholder="anonymous"
                  autoComplete="nickname"
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary session-submit"
              disabled={loading}
            >
              {loading
                ? "Initializing..."
                : mode === "bot"
                ? "▶ Start game"
                : "▶ Create room"}
            </button>
          </div>
        </form>

        <p className="session-alt">
          Have a code? <Link to="/join-room">Join a game →</Link>
        </p>
      </div>
      <Toasts items={toasts.items} />
    </Shell>
  );
};

export default CreateRoom;
