import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Shell from "../ui/Shell";
import Board from "../ui/Board";
import { DEMO_GAME } from "../ui/demoGame";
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

const RULES = [
  {
    n: "01",
    title: "Nine boards, one game",
    body: "The board is a 3×3 grid of tic-tac-toe boards. Win a small board to capture it.",
  },
  {
    n: "02",
    title: "Your move sends them",
    body: "The cell you play decides which board your opponent must play in next.",
  },
  {
    n: "03",
    title: "Three in a row wins",
    body: "Capture three boards in a line. Sent to a captured board? Play anywhere.",
  },
];

const Home = () => {
  const [n, setN] = useState(0);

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
          <p className="eyebrow">Ultimate tic-tac-toe</p>
          <h1 className="hero-title">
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
          <Link to="/join-room" className="hero-join">
            Have a room code? <span className="x">Join a game →</span>
          </Link>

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

      <section className="rules">
        <p className="eyebrow">Protocol</p>
        <div className="rules-grid">
          {RULES.map((r) => (
            <article key={r.n} className="rule frame">
              <span className="rule-n">{r.n}</span>
              <h2>{r.title}</h2>
              <p>{r.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="specs">
        <p className="eyebrow">System</p>
        <div className="specs-grid">
          <div>
            <h3>Server-authoritative</h3>
            <p>
              A Go server checks every move against the rules. Your browser
              only sends intent, so nobody can cheat.
            </p>
          </div>
          <div>
            <h3>Real-time</h3>
            <p>
              WebSockets push every move instantly. Drop your connection and
              you&apos;re back in your seat when it returns.
            </p>
          </div>
          <div>
            <h3>Spectate anything</h3>
            <p>
              Share the room link and anyone can watch live. Chat and rematches
              are built in.
            </p>
          </div>
        </div>
      </section>
    </Shell>
  );
};

export default Home;
