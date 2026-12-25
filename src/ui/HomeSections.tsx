import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { createRoom, loadName, ServerStats } from "../api/server";
import { Difficulty } from "../types/protocol";

const fmt = (n: number) => n.toLocaleString("en-US");

function humanWinRate(stats: ServerStats | null, d: Difficulty): string | null {
  const r = stats?.vsBot[d];
  if (!r) return null;
  const total = r.humanWins + r.botWins + r.draws;
  if (total < 5) return null; // too few games to quote a rate
  return `${Math.round((r.humanWins / total) * 100)}%`;
}

// ---------- live status strip ----------

export const LiveStrip: React.FC<{ stats: ServerStats | null; checked: boolean }> = ({
  stats,
  checked,
}) => {
  const hard = humanWinRate(stats, "hard");
  return (
    <div className="live-strip" aria-live="polite">
      <span className="live-item">
        <span className={`status-dot ${stats ? "" : "off"}`} />
        {stats ? "Server online" : checked ? "Server offline" : "Pinging server"}
      </span>
      {stats && (
        <>
          <span className="live-item">
            <b>{fmt(stats.roomsOpen)}</b> rooms open
          </span>
          <span className="live-item">
            <b>{fmt(stats.gamesStarted)}</b> games played
          </span>
          <span className="live-item">
            <b>{fmt(stats.movesPlayed)}</b> moves made
          </span>
          <span className="live-item">
            {hard ? (
              <>
                humans beat <span className="x">HARD</span> <b>{hard}</b> of the time
              </>
            ) : (
              <>
                <span className="x">HARD</span> is still undefeated
              </>
            )}
          </span>
        </>
      )}
    </div>
  );
};

// ---------- architecture diagram ----------

export const Architecture: React.FC = () => (
  <div className="arch frame">
    <div className="frame-title">
      <span>topology</span>
      <span>ws://</span>
    </div>
    <svg viewBox="0 0 640 230" className="arch-svg" role="img" aria-label="Browsers connect to the Go game server over WebSockets">
      <defs>
        <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M0,0 L10,5 L0,10 z" fill="currentColor" />
        </marker>
      </defs>

      {/* clients */}
      {[
        { y: 30, label: "PLAYER X", cls: "x" },
        { y: 98, label: "PLAYER O", cls: "o" },
        { y: 166, label: "SPECTATOR", cls: "dim" },
      ].map((c, i) => (
        <g key={c.label} className={`arch-node arch-${c.cls}`}>
          <rect x="10" y={c.y} width="150" height="44" />
          <text x="85" y={c.y + 27}>{c.label}</text>
          <path id={`wire-${i}`} className="arch-wire" d={`M160,${c.y + 22} C 260,${c.y + 22} 300,115 400,115`} />
          <circle r="4" className="arch-packet">
            <animateMotion dur={`${2.2 + i * 0.5}s`} repeatCount="indefinite" begin={`${i * 0.4}s`}>
              <mpath href={`#wire-${i}`} />
            </animateMotion>
          </circle>
          <circle r="3" className="arch-packet arch-packet-back">
            <animateMotion dur={`${2.2 + i * 0.5}s`} repeatCount="indefinite" begin={`${1 + i * 0.3}s`} keyPoints="1;0" keyTimes="0;1" calcMode="linear">
              <mpath href={`#wire-${i}`} />
            </animateMotion>
          </circle>
        </g>
      ))}

      {/* server */}
      <g className="arch-server">
        <rect x="400" y="40" width="230" height="150" />
        <text x="515" y="68" className="arch-title">GO GAME SERVER</text>
        {["rules engine", "rooms · timers", "MCTS bot", "chat · stats"].map((t, i) => (
          <text key={t} x="420" y={98 + i * 24} className="arch-line">
            ▸ {t}
          </text>
        ))}
      </g>
    </svg>
    <p className="arch-caption">
      Browsers send only intent, like <code>{"{\"type\":\"move\",\"board\":4,\"cell\":2}"}</code>.
      The server validates it, updates the one true game state, and broadcasts it
      to everyone in the room.
    </p>
  </div>
);

// ---------- MCTS explainer ----------

const STEPS = [
  {
    n: "01",
    name: "Select",
    body: "Walk down the tree of explored moves, balancing moves that won often against ones barely tried.",
  },
  {
    n: "02",
    name: "Expand",
    body: "Reach a position with untried moves and add one new move to the tree.",
  },
  {
    n: "03",
    name: "Simulate",
    body: "Play random moves from there to the end of the game, fast.",
  },
  {
    n: "04",
    name: "Backpropagate",
    body: "Send the result back up the path so every move on it learns whether it led to a win.",
  },
];

// A tiny tree that highlights the part each step works on.
const StepTree: React.FC<{ step: number }> = ({ step }) => (
  <svg viewBox="0 0 120 90" className={`tree tree-${step}`} aria-hidden="true">
    <line x1="60" y1="12" x2="30" y2="42" className="t-edge t-path" />
    <line x1="60" y1="12" x2="90" y2="42" className="t-edge" />
    <line x1="30" y1="42" x2="18" y2="72" className="t-edge" />
    <line x1="30" y1="42" x2="42" y2="72" className="t-edge t-path t-new" />
    {step === 2 && <path d="M42,72 l6,6 -6,6 6,6" className="t-rollout" />}
    <circle cx="60" cy="12" r="6" className="t-node t-path" />
    <circle cx="30" cy="42" r="6" className="t-node t-path" />
    <circle cx="90" cy="42" r="6" className="t-node" />
    <circle cx="18" cy="72" r="6" className="t-node" />
    <circle cx="42" cy="72" r="6" className="t-node t-path t-new" />
  </svg>
);

export const MctsSteps: React.FC = () => (
  <div className="mcts">
    {STEPS.map((s, i) => (
      <article key={s.n} className="mcts-step frame">
        <StepTree step={i} />
        <span className="mcts-n">{s.n}</span>
        <h3>{s.name}</h3>
        <p>{s.body}</p>
      </article>
    ))}
  </div>
);

// ---------- opponent cards ----------

const OPPONENTS: {
  d: Difficulty;
  sims: string;
  think: string;
  blurb: string;
}[] = [
  { d: "easy", sims: "60", think: "~5 ms", blurb: "Grabs wins when it sees them. Otherwise, mostly vibes." },
  { d: "medium", sims: "3,000", think: "~0.2 s", blurb: "Plans a few moves deep. Punishes careless sends." },
  { d: "hard", sims: "30,000", think: "~2 s", blurb: "Explores tens of thousands of futures every turn." },
];

export const Opponents: React.FC<{ stats: ServerStats | null }> = ({ stats }) => {
  const navigate = useNavigate();
  const [starting, setStarting] = useState<Difficulty | null>(null);

  const start = async (d: Difficulty) => {
    setStarting(d);
    try {
      const t = await createRoom("bot", loadName(), d);
      navigate(`/game/${t.roomId}`);
    } catch {
      navigate(`/create-room?mode=bot`);
    }
  };

  return (
    <div className="opponents">
      {OPPONENTS.map((o) => {
        const rate = humanWinRate(stats, o.d);
        return (
          <button
            key={o.d}
            className={`opponent frame opponent-${o.d}`}
            onClick={() => start(o.d)}
            disabled={starting !== null}
          >
            <span className="opponent-tag">MCTS::{o.d.toUpperCase()}</span>
            <span className="opponent-meter" aria-hidden="true">
              {Array.from({ length: 3 }, (_, i) => (
                <i key={i} className={i <= OPPONENTS.findIndex((x) => x.d === o.d) ? "on" : ""} />
              ))}
            </span>
            <span className="opponent-blurb">{o.blurb}</span>
            <dl className="opponent-stats">
              <div>
                <dt>Sims / move</dt>
                <dd>{o.sims}</dd>
              </div>
              <div>
                <dt>Think time</dt>
                <dd>{o.think}</dd>
              </div>
              <div>
                <dt>Humans win</dt>
                <dd>{rate ?? "—"}</dd>
              </div>
            </dl>
            <span className="opponent-cta">
              {starting === o.d ? "Initializing..." : "Engage →"}
            </span>
          </button>
        );
      })}
    </div>
  );
};

// ---------- feature grid ----------

const FEATURES = [
  ["Cheat-proof", "Every move is validated by the server, never the browser."],
  ["Auto-reconnect", "Lose signal or refresh: you're back in your seat."],
  ["Spectators", "Share the link and anyone can watch live."],
  ["Rematch", "One click, and sides swap for fairness."],
  ["Live chat", "Talk trash in real time while you play a friend."],
  ["Turn clock", "60 seconds per move in PvP. No stalling."],
  ["No account", "No sign-up, no email. Just play."],
  ["Any screen", "Built for phones as carefully as desktops."],
];

export const FeatureGrid: React.FC = () => (
  <div className="features">
    {FEATURES.map(([t, b], i) => (
      <div key={t} className="feature">
        <span className="feature-n">{String(i + 1).padStart(2, "0")}</span>
        <h3>{t}</h3>
        <p>{b}</p>
      </div>
    ))}
  </div>
);
