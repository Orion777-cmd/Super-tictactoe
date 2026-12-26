import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Shell from "../ui/Shell";
import Board from "../ui/Board";
import Glyph from "../ui/Glyph";
import Toasts from "../ui/Toasts";
import { useToasts } from "../ui/useToasts";
import { sfx } from "../ui/sound";
import { useGameSocket } from "../hooks/useGameSocket";
import { loadToken, roomExists } from "../api/server";
import { ChatMessage, Mark, PlayerView, StateMessage } from "../types/protocol";
import { usePageMeta } from "../ui/usePageMeta";
import "./game.css";

const SIMS: Record<string, string> = {
  easy: "60",
  medium: "3,000",
  hard: "30,000",
};

// Seconds left until deadline, ticking; null without a deadline.
function useCountdown(deadline: number | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (deadline === null) return;
    const id = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(id);
  }, [deadline]);
  if (deadline === null) return null;
  return Math.max(0, (deadline - now) / 1000);
}

interface LogEntry {
  n: number;
  mark: "X" | "O";
  board: number;
  cell: number;
  captured?: "X" | "O" | "draw";
}

// Builds a move log from successive states. Only moves seen while connected
// are listed, numbered by how many cells are filled.
function useMoveLog(g: StateMessage | null) {
  const [log, setLog] = useState<LogEntry[]>([]);
  const prev = useRef<StateMessage | null>(null);
  useEffect(() => {
    if (!g) return;
    const before = prev.current;
    prev.current = g;
    const filled = g.game.cells.flat().filter((c) => c !== "").length;
    if (filled === 0) {
      setLog([]);
      return;
    }
    const last = g.game.last;
    if (!last || !before) return;
    const was = before.game.cells[last.board][last.cell];
    const mark = g.game.cells[last.board][last.cell];
    if (was !== "" || (mark !== "X" && mark !== "O")) return;
    const result = g.game.boards[last.board];
    const captured =
      before.game.boards[last.board] === "" && result !== "" ? result : undefined;
    setLog((l) => [
      ...l,
      { n: filled, mark, board: last.board, cell: last.cell, captured },
    ]);
    sfx.place(mark);
    if (captured && captured !== "draw") sfx.capture();
  }, [g]);
  return log;
}

const PlayerCard: React.FC<{
  seat: "X" | "O";
  player: PlayerView;
  difficulty?: string;
  active: boolean;
  isYou: boolean;
  secondsLeft: number | null;
  timeout: number;
}> = ({ seat, player, difficulty, active, isYou, secondsLeft, timeout }) => {
  const tag = player.isBot
    ? `MCTS · ${difficulty?.toUpperCase()}`
    : !player.joined
    ? "Awaiting"
    : isYou
    ? "You"
    : player.connected
    ? "Online"
    : "Signal lost";
  return (
    <div
      className={`player player-${seat} ${active ? "is-active" : ""} ${
        player.joined ? "" : "is-empty"
      }`}
    >
      <div className="player-glyph">
        <Glyph mark={seat} />
      </div>
      <div className="player-info">
        <span className="player-name">
          {player.joined ? player.name : "Open seat"}
        </span>
        <span className="player-tag">
          <span
            className={`status-dot ${
              player.joined && !player.connected ? "off" : ""
            }`}
          />
          {tag}
        </span>
      </div>
      {active && secondsLeft !== null && (
        <div className="player-clock">
          <span>{Math.ceil(secondsLeft)}s</span>
          <i style={{ transform: `scaleX(${secondsLeft / timeout})` }} />
        </div>
      )}
    </div>
  );
};

function statusLine(g: StateMessage): {
  text: string;
  tone: "x" | "o" | "dim";
  thinking?: boolean;
} {
  const { game, players, you } = g;
  if (game.result === "draw") return { text: "STALEMATE", tone: "dim" };
  if (game.result) {
    const winner = game.result as "X" | "O";
    if (you === winner) return { text: "VICTORY", tone: winner === "X" ? "x" : "o" };
    if (you) return { text: "DEFEAT", tone: "dim" };
    return { text: `${players[winner].name.toUpperCase()} WINS`, tone: winner === "X" ? "x" : "o" };
  }
  if (!players.O.joined) return { text: "AWAITING OPPONENT", tone: "dim" };
  const next = game.next as "X" | "O";
  const tone = next === "X" ? "x" : "o";
  if (next === you) return { text: "YOUR MOVE", tone };
  if (players[next].isBot)
    return { text: "ADVERSARY COMPUTING", tone, thinking: true };
  return { text: `${players[next].name.toUpperCase()} TO MOVE`, tone };
}

const Chat: React.FC<{
  messages: ChatMessage[];
  you: Mark;
  connected: boolean;
  onSend: (text: string) => void;
}> = ({ messages, you, connected, onSend }) => {
  const [text, setText] = useState("");
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [messages]);
  return (
    <div className="chat">
      <div className="chat-log">
        {messages.length === 0 && (
          <p className="panel-empty">Channel open. Say something.</p>
        )}
        {messages.map((m) => (
          <p key={`${m.at}-${m.from}`} className="chat-line">
            <span className={m.from === "X" ? "x" : "o"}>{m.name}</span>
            <span className="chat-text">{m.text}</span>
          </p>
        ))}
        <div ref={end} />
      </div>
      <form
        className="input chat-input"
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          onSend(text);
          setText("");
        }}
      >
        <input
          value={text}
          maxLength={300}
          disabled={!connected || you === ""}
          placeholder={you === "" ? "spectators are read-only" : "transmit..."}
          onChange={(e) => setText(e.target.value)}
        />
      </form>
    </div>
  );
};

const TURN_TIMEOUT = 60;

const Game: React.FC = () => {
  const { roomId = "" } = useParams<{ roomId: string }>();
  const [token] = useState(() => loadToken(roomId));
  const [exists, setExists] = useState<boolean | null>(null);
  const [copied, setCopied] = useState(false);
  const socket = useGameSocket(roomId, token);
  const toasts = useToasts();
  const g = socket.game;
  const log = useMoveLog(g);
  const secondsLeft = useCountdown(g?.game.deadline ?? null);
  const logEnd = useRef<HTMLDivElement>(null);
  usePageMeta("/game", "/");

  useEffect(() => {
    roomExists(roomId).then(setExists);
  }, [roomId]);

  const { error } = socket;
  const push = toasts.push;
  useEffect(() => {
    if (error) {
      push(error.message);
      sfx.error();
    }
  }, [error, push]);

  const result = g?.game.result ?? "";
  const you = g?.you ?? "";
  useEffect(() => {
    if (!result || !you) return;
    if (result === you) sfx.win();
    else if (result !== "draw") sfx.lose();
  }, [result, you]);

  useEffect(() => {
    logEnd.current?.scrollIntoView({ block: "nearest" });
  }, [log]);

  if (exists === false) {
    return (
      <Shell rain={0.5}>
        <div className="void">
          <p className="eyebrow">Error 404</p>
          <h1 className="glitch" data-text="ROOM NOT FOUND">
            ROOM NOT FOUND
          </h1>
          <p>
            Room <span className="x">{roomId}</span> doesn&apos;t exist or has
            expired. Rooms close after 30 minutes with nobody in them.
          </p>
          <Link to="/" className="btn btn-primary">
            ◀ Back to base
          </Link>
        </div>
      </Shell>
    );
  }

  if (!g) {
    return (
      <Shell rain={0.5} footer={false}>
        <div className="void">
          <p className="prompt cursor">
            {socket.connection === "reconnecting"
              ? "CANNOT REACH GAME SERVER. RETRYING"
              : "ESTABLISHING UPLINK"}
          </p>
        </div>
      </Shell>
    );
  }

  const status = statusLine(g);
  const waiting = g.mode === "pvp" && !g.players.O.joined;
  const shareLink = `${window.location.origin}/join-room/${g.roomId}`;
  const rematch = g.rematch ?? [];
  const iAskedRematch = you !== "" && rematch.includes(you);
  const theyAskedRematch = you !== "" && rematch.some((s) => s !== you);
  const live = socket.connection === "open";

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      push("Couldn't copy. Select the link and copy it manually.");
    }
  };

  return (
    <Shell
      rain={0.35}
      footer={false}
      status={
        <span className="room-chip">
          <span className={`status-dot ${live ? "" : "off"}`} />
          ROOM://{g.roomId}
        </span>
      }
    >
      {!live && (
        <div className="uplink-lost">
          {socket.connection === "closed"
            ? "DISCONNECTED"
            : "SIGNAL LOST · RECONNECTING"}
        </div>
      )}

      <div className="arena">
        <aside className="hud hud-left">
          <PlayerCard
            seat="X"
            player={g.players.X}
            difficulty={g.difficulty}
            active={!result && g.game.next === "X" && !waiting}
            isYou={you === "X"}
            secondsLeft={secondsLeft}
            timeout={TURN_TIMEOUT}
          />
          <div className="versus">VS</div>
          <PlayerCard
            seat="O"
            player={g.players.O}
            difficulty={g.difficulty}
            active={!result && g.game.next === "O" && !waiting}
            isYou={you === "O"}
            secondsLeft={secondsLeft}
            timeout={TURN_TIMEOUT}
          />

          <dl className="meta">
            <div>
              <dt>Mode</dt>
              <dd>{g.mode === "bot" ? "vs machine" : "vs human"}</dd>
            </div>
            <div>
              <dt>Role</dt>
              <dd>{you ? `player ${you}` : "spectator"}</dd>
            </div>
            <div>
              <dt>Watching</dt>
              <dd>{g.spectators}</dd>
            </div>
          </dl>
        </aside>

        <section className="stage">
          <div className={`status status-${status.tone}`}>
            <span className="prompt cursor">{status.text}</span>
            {status.thinking && g.difficulty && (
              <span className="thinking">
                <i />
                {SIMS[g.difficulty]} simulations
              </span>
            )}
            {!status.thinking && !result && !waiting && (
              <span className="status-hint">
                {g.game.active === -1
                  ? "free move · any open board"
                  : `forced · board B${g.game.active + 1}`}
              </span>
            )}
          </div>

          <div className="board-wrap">
            <Board
              game={g.game}
              you={you}
              canMove={you !== "" && g.game.next === you && !waiting && live}
              onCellClick={socket.move}
            />

            {waiting && you === "X" && (
              <div className="overlay">
                <div className="overlay-card frame">
                  <p className="eyebrow">Room open</p>
                  <p className="room-code">{g.roomId}</p>
                  <p className="overlay-sub">
                    Send this link to your opponent. The game starts the moment
                    they join.
                  </p>
                  <div className="share">
                    <code>{shareLink}</code>
                    <button className="btn btn-primary" onClick={copyLink}>
                      {copied ? "✓ Copied" : "Copy link"}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {result && (
              <div className="overlay overlay-end">
                <div className="overlay-card frame">
                  <p className="eyebrow">Game over · {log.length || "—"} moves</p>
                  <h2
                    className={`end-title glitch end-${status.tone}`}
                    data-text={status.text}
                  >
                    {status.text}
                  </h2>
                  <p className="overlay-sub">
                    {theyAskedRematch && !iAskedRematch
                      ? "Your opponent wants a rematch."
                      : iAskedRematch
                      ? "Waiting for your opponent to accept..."
                      : you
                      ? "Sides swap for the next game."
                      : "Waiting to see if they play again."}
                  </p>
                  <div className="end-actions">
                    {you && (
                      <button
                        className="btn btn-primary"
                        onClick={socket.rematch}
                        disabled={iAskedRematch}
                      >
                        {theyAskedRematch && !iAskedRematch
                          ? "✓ Accept rematch"
                          : iAskedRematch
                          ? "Requested"
                          : "↻ Rematch"}
                      </button>
                    )}
                    <Link to="/" className="btn">
                      Exit
                    </Link>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        <aside className="hud hud-right">
          <div className="panel frame">
            <div className="frame-title">
              <span>move_log</span>
              <span>{log.length.toString().padStart(2, "0")}</span>
            </div>
            <div className="move-log">
              {log.length === 0 && (
                <p className="panel-empty">
                  {waiting ? "Awaiting opponent." : "No moves yet."}
                </p>
              )}
              {log.map((e) => (
                <div key={e.n} className="move">
                  <span className="move-n">
                    {e.n.toString().padStart(2, "0")}
                  </span>
                  <span className={e.mark === "X" ? "x" : "o"}>{e.mark}</span>
                  <span className="move-at">
                    B{e.board + 1}·C{e.cell + 1}
                  </span>
                  {e.captured && (
                    <span
                      className={`move-cap ${
                        e.captured === "X" ? "x" : e.captured === "O" ? "o" : ""
                      }`}
                    >
                      {e.captured === "draw" ? "NULL" : "CAPTURE"}
                    </span>
                  )}
                </div>
              ))}
              <div ref={logEnd} />
            </div>
          </div>

          {g.mode === "pvp" && (
            <div className="panel frame">
              <div className="frame-title">
                <span>comms</span>
                <span>{socket.chat.length}</span>
              </div>
              <Chat
                messages={socket.chat}
                you={you}
                connected={live}
                onSend={socket.sendChat}
              />
            </div>
          )}
        </aside>
      </div>

      <Toasts items={toasts.items} />
    </Shell>
  );
};

export default Game;
