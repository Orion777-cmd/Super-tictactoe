import "./joinroom.styles.css";
import Input from "../../components/input/input.component";
import Button from "../../components/button/button.component";
import ThemeButton from "../../components/themeButton/themeButton.component";
import ToastPopups from "../../components/toast/toast.component";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useState } from "react";
import {
  joinRoom,
  loadName,
  loadToken,
  parseRoomCode,
  saveName,
} from "../../api/server";

const JoinRoom = () => {
  const { roomId: linkedRoom } = useParams<{ roomId?: string }>();
  const [input, setInput] = useState(linkedRoom ?? "");
  const [name, setName] = useState(loadName);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState(false);
  const [toastMsg, setToastMsg] = useState("");
  const navigate = useNavigate();

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setToast(true);
    setTimeout(() => setToast(false), 3000);
  };

  const handleJoin = async () => {
    const roomId = parseRoomCode(input);
    if (!roomId) {
      showToast("Enter a room code or paste the invite link.");
      return;
    }
    // Already seated in this room (e.g. the host opened their own link).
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
      showToast(err instanceof Error ? err.message : "Failed to join room");
      setLoading(false);
    }
  };

  return (
    <div className="page-center">
      <div className="joinpage-container">
        <div className="theme-button-container">
          <ThemeButton />
        </div>

        <div className="logo-container">
          <img src="/mainLogo.svg" alt="Main Logo" height={120} />
          <h1 className="title">Join Game</h1>
        </div>

        <div className="text-desc">
          <p className="text">
            {linkedRoom
              ? `You've been invited to room ${linkedRoom.toUpperCase()}.`
              : "Enter the room code or paste the invite link from your friend."}{" "}
            If both seats are taken, you'll watch the game instead.
          </p>
        </div>

        {!linkedRoom && (
          <div className="input-outer-container">
            <Input
              label="Room code or invite link"
              type="text"
              name="roomId"
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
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

        <div className="optional-cotnainer">
          <p>
            Want to start your own?{" "}
            <span className="create-link">
              <Link to="/create-room">Create a game</Link>
            </span>
          </p>
        </div>

        <div className="container-button">
          <Button
            label={loading ? "Joining..." : "Join Game"}
            onClick={handleJoin}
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

export default JoinRoom;
