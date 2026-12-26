import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Shell from "../ui/Shell";
import Board from "../ui/Board";
import { DEMO_GAME } from "../ui/demoGame";
import Tutorial from "../ui/Tutorial";
import {
  Architecture,
  FeatureGrid,
  LiveStrip,
  MctsSteps,
  Opponents,
} from "../ui/HomeSections";
import { useServerStats } from "../ui/useServerStats";
import { usePageMeta } from "../ui/usePageMeta";
import { BoardResult, GameView, Mark } from "../types/protocol";
import "./home.css";

// Rebuilds the board after `n` moves of the recorded demo game.
function demoView(n: number): GameView {
  const cells: Mark[][] = Array.from({ length: 9 }, () => Array(9).fill(""));
  for (let i = 0; i < n; i++) {
    const [b, c] = DEMO_GAME[i];
    cells[b][c] = i % 2 === 0 ? "X" : "O";
  }
  const step = n > 0 ? DEMO_GAME[n - 1] : null;
  const boards = (step ? step[2] : ".........")
    .split("")
    .map((ch) => (ch === "." ? "" : ch === "D" ? "draw" : ch)) as BoardResult[];
  return {
    cells,
    boards,
    next: n % 2 === 0 ? "X" : "O",
    active: step ? step[3] : -1,
    result: (step?.[4] ?? "") as BoardResult,
    last: step ? { board: step[0], cell: step[1] } : null,
    deadline: null,
  };
}

const Home = () => {
  const [n, setN] = useState(0);
  const { stats, checked } = useServerStats();
  usePageMeta("/");

  useEffect(() => {
    const done = n >= DEMO_GAME.length;
    const id = setTimeout(
      () => setN(done ? 0 : n + 1),
      done ? 4200 : n === 0 ? 900 : 520
    );
    return () => clearTimeout(id);
  }, [n]);

  const view = useMemo(() => demoView(n), [n]);
  const winner = view.result;

  return (
    <Shell>
      <section className="hero">
        <div className="hero-copy">
          <h1 className="hero-title">
            <span className="eyebrow hero-eyebrow">
              Play ultimate tic-tac-toe online
            </span>
            <span className="glitch" data-text="SUPER">
              SUPER
            </span>
            <br />
            TIC<span className="x">·</span>TAC<span className="o">·</span>TOE
          </h1>
          <p className="hero-sub">
            Eighty-one cells. Nine battles. One war. Every move you make decides
            where your opponent fights next.
          </p>

          <div className="hero-actions">
            <Link to="/create-room?mode=bot" className="btn btn-primary">
              ▶ Play the machine
            </Link>
            <Link to="/create-room" className="btn">
              ⇄ Challenge a friend
            </Link>
          </div>
          <p className="hero-links">
            <Link to="/join-room">
              Have a room code? <span className="x">Join a game →</span>
            </Link>
            <Link to="/how-to-play">
              New to the game? <span className="x">Read the rules →</span>
            </Link>
          </p>

          <dl className="hero-stats">
            <div>
              <dt>Engine</dt>
              <dd>Monte Carlo tree search</dd>
            </div>
            <div>
              <dt>Hard mode</dt>
              <dd>30,000 sims / move</dd>
            </div>
            <div>
              <dt>Accounts</dt>
              <dd>None needed</dd>
            </div>
          </dl>
        </div>

        <div className="hero-demo frame">
          <div className="frame-title">
            <span>replay://mcts_vs_mcts</span>
            <span className="demo-move">
              {winner ? (
                <span className={winner === "X" ? "x" : "o"}>
                  {winner} wins
                </span>
              ) : (
                <>
                  move {String(n).padStart(2, "0")}/{DEMO_GAME.length}
                </>
              )}
            </span>
          </div>
          <div className="demo-board">
            <Board game={view} you="" canMove={false} onCellClick={() => {}} />
          </div>
        </div>
      </section>

      <LiveStrip stats={stats} checked={checked} />

      <section className="block">
        <Tutorial />
      </section>

      <section className="block">
        <p className="eyebrow">Choose your opponent</p>
        <h2 className="section-title">
          Three minds. <span className="x">One algorithm.</span>
        </h2>
        <p className="section-sub">
          Every difficulty runs the same Monte Carlo tree search. The only
          difference is how many futures it gets to imagine before it moves.
        </p>
        <Opponents stats={stats} />
      </section>

      <section className="block">
        <p className="eyebrow">Under the hood</p>
        <h2 className="section-title">
          How the machine <span className="x">thinks</span>
        </h2>
        <p className="section-sub">
          The bot doesn&apos;t know any strategy. On every turn it repeats four
          steps thousands of times, then plays the move it explored most.
        </p>
        <MctsSteps />

        <div className="hood-split">
          <div>
            <h3 className="hood-title">One source of truth</h3>
            <p className="section-sub">
              Games run on a Go server, not in your browser. Every client keeps
              a WebSocket open and the server pushes each new state the moment
              a move lands, so both players and every spectator always see the
              same board.
            </p>
            <ul className="hood-list">
              <li>
                <span className="x">Go</span> game server, one goroutine
                per WebSocket connection
              </li>
              <li>
                <span className="x">React + TypeScript</span> client with
                auto-reconnect
              </li>
              <li>
                <span className="x">Tested</span>: rules, bot strength, rooms,
                and full games over real sockets
              </li>
            </ul>
          </div>
          <Architecture />
        </div>
      </section>

      <section className="block">
        <p className="eyebrow">Features</p>
        <h2 className="section-title">Built to be played</h2>
        <FeatureGrid />
      </section>

      <section className="cta frame">
        <div>
          <p className="eyebrow">Ready</p>
          <h2 className="cta-title">
            The machine is <span className="x">waiting</span>.
          </h2>
        </div>
        <div className="cta-actions">
          <Link to="/create-room?mode=bot" className="btn btn-primary">
            ▶ Play the machine
          </Link>
          <Link to="/create-room" className="btn">
            ⇄ Challenge a friend
          </Link>
        </div>
      </section>
    </Shell>
  );
};

export default Home;
