import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Shell from "../ui/Shell";
import Toasts from "../ui/Toasts";
import { useToasts } from "../ui/useToasts";
import {
  joinRoom,
  loadName,
  loadToken,
  parseRoomCode,
  saveName,
} from "../api/server";
import { usePageMeta } from "../ui/usePageMeta";
import "./session.css";

const JoinRoom = () => {
  const { roomId: linkedRoom } = useParams<{ roomId?: string }>();
  const [code, setCode] = useState(linkedRoom?.toUpperCase() ?? "");
  const [name, setName] = useState(loadName);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const toasts = useToasts();
  usePageMeta("/join-room");

  const join = async (e: React.FormEvent) => {
    e.preventDefault();
    const roomId = parseRoomCode(code);
    if (!roomId) {
      toasts.push("Enter a room code or paste the invite link.");
      return;
    }
    // Already seated here (e.g. the host opened their own invite link).
    if (loadToken(roomId)) {
      navigate(`/game/${roomId}`);
      return;
    }
    setLoading(true);
    try {
      saveName(name);
      await joinRoom(roomId, name);
      navigate(`/game/${roomId}`);
    } catch (err) {
      toasts.push(err instanceof Error ? err.message : "Failed to join room");
      setLoading(false);
    }
  };

  return (
    <Shell rain={0.6}>
      <div className="session">
        <p className="eyebrow">
          {linkedRoom ? "Incoming transmission" : "Join session"}
        </p>
        <h1 className="session-title">
          {linkedRoom ? (
            <>
              You&apos;ve been <span className="o">challenged</span>
            </>
          ) : (
            <>
              Enter the <span className="x">grid</span>
            </>
          )}
        </h1>

        <form className="frame session-card" onSubmit={join}>
          <div className="frame-title">
            <span>join_session.sh</span>
            <span className="dots">
              <i />
              <i />
              <i />
            </span>
          </div>

          <div className="session-body">
            <div className="field">
              <label htmlFor="code">Room code</label>
              <div className="input input-code">
                <input
                  id="code"
                  value={code}
                  placeholder="K7QX2M"
                  autoComplete="off"
                  spellCheck={false}
                  autoFocus={!linkedRoom}
                  onChange={(e) => setCode(e.target.value)}
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="name">Callsign (optional)</label>
              <div className="input">
                <input
                  id="name"
                  value={name}
                  maxLength={24}
                  placeholder="anonymous"
                  autoComplete="nickname"
                  autoFocus={!!linkedRoom}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
            </div>

            <p className="session-note">
              If both seats are taken you&apos;ll join as a spectator.
            </p>

            <button
              type="submit"
              className="btn btn-primary session-submit"
              disabled={loading}
            >
              {loading ? "Connecting..." : "▶ Join game"}
            </button>
          </div>
        </form>

        <p className="session-alt">
          Want your own? <Link to="/create-room">Start a game →</Link>
        </p>
      </div>
      <Toasts items={toasts.items} />
    </Shell>
  );
};

export default JoinRoom;
