import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import BigXO from "../../components/BigXO/bigXo.component";
import Avatar from "../../components/avatar/avatar.component";
import ThemeButton from "../../components/themeButton/themeButton.component";
import GameLoading from "../../components/GameLoading/GameLoading";
import GameChat from "../../components/GameChat/GameChat";
import MusicPlayer from "../../components/MusicPlayer/MusicPlayer";
import RematchButton from "../../components/RematchButton/RematchButton";
import Copy from "../../components/copy/copy.component";
import ErrorBoundary from "../../components/ErrorBoundary/ErrorBoundary";
import { useGameSocket } from "../../hooks/useGameSocket";
import { useNotificationContext } from "../../context/NotificationContext";
import { loadToken, roomExists } from "../../api/server";
import { Mark, PlayerView, StateMessage } from "../../types/protocol";
import "./gamepage.styles.css";

// useCountdown returns the whole seconds left until deadline, ticking.
function useCountdown(deadline: number | null): number | null {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (deadline === null) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [deadline]);
  if (deadline === null) return null;
  return Math.max(0, Math.ceil((deadline - now) / 1000));
}

const PlayerCard: React.FC<{
  seat: "X" | "O";
  player: PlayerView;
  isTurn: boolean;
  isYou: boolean;
  side: "one" | "two";
}> = ({ seat, player, isTurn, isYou, side }) => (
  <div className={`player-info player-${side}`}>
    <div className="player-info-container">
      {player.joined ? (
        <>
          <Avatar
            userId={`${seat}-${player.name}`}
            username={player.name}
            size={60}
            className={`game-avatar ${isTurn ? "current-turn" : ""}`}
          />
          <p className="player-name">
            {player.name}
            {isYou && " (you)"}
          </p>
          <p className="player-presence">
            <span className={`presence-dot ${player.connected ? "on" : ""}`} />
            {player.isBot
              ? "Computer"
              : player.connected
              ? "Online"
              : "Reconnecting..."}
          </p>
        </>
      ) : (
        <>
          <div className="waiting-avatar">
            <span className="waiting-icon">⏳</span>
          </div>
          <p className="player-name waiting-text">Waiting for player...</p>
        </>
      )}
    </div>
    <div className="player-score">
      <span className="score-label">Plays</span>
      <span className="score-value">{seat}</span>
    </div>
  </div>
);

function statusText(g: StateMessage, secondsLeft: number | null): string {
  const { game, players, you } = g;
  if (game.result === "draw") return "It's a draw";
  if (game.result) return `${players[game.result as "X" | "O"].name} wins`;
  if (!players.O.joined) return "Waiting for an opponent";
  const mover = players[game.next as "X" | "O"];
  const clock = secondsLeft !== null ? ` · ${secondsLeft}s` : "";
  if (game.next === you) return `Your turn${clock}`;
  if (mover.isBot) return `${mover.name} is thinking...`;
  return `${mover.name}'s turn${clock}`;
}

function resultTitle(result: string, you: Mark): string {
  if (result === "draw") return "It's a Draw!";
  if (you === "") return `${result} Wins!`;
  return result === you ? "You Won!" : "You Lost";
}

const GamePage: React.FC = () => {
  const { roomId = "" } = useParams<{ roomId: string }>();
  const [token] = useState(() => loadToken(roomId));
  const [exists, setExists] = useState<boolean | null>(null);
  const [isCopied, setIsCopied] = useState(false);
  const socket = useGameSocket(roomId, token);
  const notifications = useNotificationContext();

  useEffect(() => {
    roomExists(roomId).then(setExists);
  }, [roomId]);

  const { error } = socket;
  useEffect(() => {
    if (error) {
      notifications.showGameNotification("warning", "Heads up", error.message, {
        duration: 3500,
      });
    }
    // notifications is a new object every render; only react to new errors
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [error]);

  const g = socket.game;
  const secondsLeft = useCountdown(g?.game.deadline ?? null);

  if (exists === false) {
    return (
      <div className="game-container">
        <div className="game-missing">
          <h2>Room not found</h2>
          <p>
            Room <strong>{roomId}</strong> doesn't exist or has expired. Rooms
            close after 30 minutes with nobody in them.
          </p>
          <Link to="/" className="play-again-btn">
            Back to home
          </Link>
        </div>
      </div>
    );
  }

  if (!g) {
    return (
      <GameLoading
        message={
          socket.connection === "reconnecting"
            ? "Can't reach the game server, retrying..."
            : "Connecting to the game..."
        }
        showSkeleton={true}
      />
    );
  }

  const you = g.you;
  const shareLink = `${window.location.origin}/join-room/${g.roomId}`;
  const waiting = g.mode === "pvp" && !g.players.O.joined;
  const rematchRequested = you !== "" && (g.rematch ?? []).includes(you);
  const opponentWantsRematch =
    you !== "" && (g.rematch ?? []).some((s) => s !== you);

  return (
    <div className="game-container">
      {socket.connection !== "open" && (
        <div className="connection-banner">
          {socket.connection === "closed"
            ? "Disconnected."
            : "Connection lost, reconnecting..."}
        </div>
      )}

      <div className="game-header">
        <PlayerCard
          seat="X"
          side="one"
          player={g.players.X}
          isTurn={!g.game.result && g.game.next === "X"}
          isYou={you === "X"}
        />

        <div className="game-status">
          <p className="game-status-text">{statusText(g, secondsLeft)}</p>
          <p className="turn-info">
            Room <strong>{g.roomId}</strong>
            {g.mode === "bot" && ` · vs computer (${g.difficulty})`}
            {g.spectators > 0 && ` · ${g.spectators} watching`}
          </p>
          <p className="player-symbol">
            {you ? (
              <>
                You are: <strong>{you}</strong>
              </>
            ) : (
              "You're watching this game"
            )}
          </p>
        </div>

        <PlayerCard
          seat="O"
          side="two"
          player={g.players.O}
          isTurn={!g.game.result && g.game.next === "O"}
          isYou={you === "O"}
        />
      </div>

      {waiting && you === "X" && (
        <div className="invite-panel">
          <p>Send this link to a friend to start the game:</p>
          <div className="container-copy">
            <p className="room-link">{shareLink}</p>
            <Copy
              text={shareLink}
              isCopied={isCopied}
              setIsCopied={setIsCopied}
            />
          </div>
        </div>
      )}

      <div className="game-board-container">
        <ErrorBoundary
          fallback={
            <div className="game-board-error">
              <h3>Game Board Error</h3>
              <p>Something went wrong drawing the board. Try refreshing.</p>
            </div>
          }
        >
          <BigXO
            game={g.game}
            canMove={
              you !== "" &&
              g.game.next === you &&
              !waiting &&
              socket.connection === "open"
            }
            onCellClick={socket.move}
          />
        </ErrorBoundary>

        {g.game.result && (
          <div className="game-over-overlay">
            <div className="game-over-content">
              <div className="winner-celebration">
                <div className="celebration-icon">
                  {g.game.result === "draw"
                    ? "🤝"
                    : g.game.result === you || you === ""
                    ? "🏆"
                    : "😔"}
                </div>
                <h2 className="winner-title">
                  {resultTitle(g.game.result, you)}
                </h2>
                <p className="winner-message">
                  {opponentWantsRematch && !rematchRequested
                    ? "Your opponent wants a rematch!"
                    : rematchRequested
                    ? "Waiting for your opponent to accept..."
                    : you
                    ? "Sides swap if you play again."
                    : "Waiting to see if they play again."}
                </p>
                <div className="game-over-actions">
                  {you && (
                    <RematchButton
                      onRematch={socket.rematch}
                      disabled={rematchRequested}
                    />
                  )}
                  <Link to="/" className="play-again-btn">
                    <span className="btn-icon">🏠</span>
                    <span className="btn-text">Home</span>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="theme-button-container">
        <ThemeButton />
      </div>

      {g.mode === "pvp" && (
        <GameChat
          messages={socket.chat}
          you={you}
          connected={socket.connection === "open"}
          onSend={socket.sendChat}
        />
      )}

      <MusicPlayer />
    </div>
  );
};

export default GamePage;
