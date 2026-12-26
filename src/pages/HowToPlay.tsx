import { Link } from "react-router-dom";
import Shell from "../ui/Shell";
import Glyph from "../ui/Glyph";
import { usePageMeta } from "../ui/usePageMeta";
import "./howto.css";

// The board numbering used throughout the guide.
const MiniGrid: React.FC<{ highlight?: number; label?: string }> = ({
  highlight,
  label,
}) => (
  <div className="mini" aria-hidden="true">
    {Array.from({ length: 9 }, (_, i) => (
      <span key={i} className={i === highlight ? "on" : ""}>
        {label ? `${label}${i + 1}` : i + 1}
      </span>
    ))}
  </div>
);

const FAQ = [
  {
    q: "Is ultimate tic-tac-toe the same as super tic-tac-toe?",
    a: "Yes. Ultimate tic-tac-toe, super tic-tac-toe, meta tic-tac-toe and tic-tac-toe squared are all names for the same game: a 3×3 grid of tic-tac-toe boards where your move decides where your opponent plays next.",
  },
  {
    q: "What happens if I'm sent to a board that's already won?",
    a: "You get a free move: you can play in any board that's still open. Sending your opponent to a captured board hands them that freedom, so it's usually worth avoiding.",
  },
  {
    q: "What happens when a small board is a draw?",
    a: "It's closed and belongs to nobody. It can't count toward anyone's three in a row on the big board. On this site a board closes as soon as neither player can still win it, even before it's full.",
  },
  {
    q: "Can the game end in a draw?",
    a: "Yes. If neither player can still line up three captured boards, the game is a draw.",
  },
  {
    q: "How does the AI work?",
    a: "It uses Monte Carlo tree search. On each turn it plays out thousands of random games from the current position and picks the move that led to the most wins. Easy runs 60 simulations per move, medium 3,000 and hard 30,000.",
  },
  {
    q: "Do I need an account?",
    a: "No. Pick a name if you like and start playing. To play a friend, create a room and send them the link.",
  },
];

const HowToPlay = () => {
  usePageMeta("/how-to-play");

  return (
    <Shell rain={0.4}>
      <article className="guide">
        <header className="guide-head">
          <p className="eyebrow">Guide</p>
          <h1 className="guide-title">
            How to play <span className="x">ultimate tic-tac-toe</span>
          </h1>
          <p className="guide-lede">
            Ultimate tic-tac-toe is tic-tac-toe with a strategic twist: nine
            small boards arranged in a 3×3 grid. Win small boards to capture
            them, and capture three in a row to win. The catch is that every
            move you make decides where your opponent has to play next.
          </p>
          <div className="guide-cta">
            <Link to="/create-room?mode=bot" className="btn btn-primary">
              ▶ Play the AI
            </Link>
            <Link to="/" className="btn">
              Try the interactive tutorial
            </Link>
          </div>
        </header>

        <section className="guide-section">
          <h2>The rules</h2>
          <ol className="guide-steps">
            <li>
              <h3>The board</h3>
              <p>
                The big board is a 3×3 grid of nine small tic-tac-toe boards,
                numbered 1 to 9 from the top left. Each small board has nine
                cells, numbered the same way.
              </p>
              <MiniGrid label="B" />
            </li>
            <li>
              <h3>The first move</h3>
              <p>
                <span className="x">X</span> moves first and can play in any
                cell of any small board.
              </p>
            </li>
            <li>
              <h3>Your move sends your opponent</h3>
              <p>
                The cell you play in decides which small board your opponent
                must play in next. Play in the top-right cell of any board, and
                your opponent has to play somewhere in the top-right board.
              </p>
              <div className="guide-figure">
                <MiniGrid highlight={2} />
                <span className="guide-arrow">→</span>
                <MiniGrid highlight={2} label="B" />
                <p className="guide-caption">
                  Cell 3 sends your opponent to board B3.
                </p>
              </div>
            </li>
            <li>
              <h3>Capturing a small board</h3>
              <p>
                Get three in a row inside a small board and you capture it for
                your mark. A board where neither player can make three in a row
                anymore is a draw and closes for both players.
              </p>
            </li>
            <li>
              <h3>Sent to a closed board? Play anywhere</h3>
              <p>
                If the cell you&apos;re sent to points at a board that&apos;s
                already captured or drawn, you get a free move: play in any open
                board.
              </p>
            </li>
            <li>
              <h3>Winning</h3>
              <p>
                Capture three small boards in a row on the big board, across,
                down or diagonally, and you win. If neither player can still
                make a line of captured boards, the game is a draw.
              </p>
            </li>
          </ol>
        </section>

        <section className="guide-section">
          <h2>Strategy tips</h2>
          <div className="tips">
            <div className="tip">
              <Glyph mark="X" />
              <h3>Think about where you send them</h3>
              <p>
                Before you take a cell, look at the board it sends your opponent
                to. A great-looking move is a bad one if it sends them to a
                board where they can win.
              </p>
            </div>
            <div className="tip">
              <Glyph mark="O" />
              <h3>Don&apos;t hand out free moves</h3>
              <p>
                Sending your opponent to a captured or drawn board lets them
                play anywhere, often exactly where they want. Avoid it unless
                the free move can&apos;t hurt you.
              </p>
            </div>
            <div className="tip">
              <Glyph mark="X" />
              <h3>The center board matters most</h3>
              <p>
                Board B5 is part of four winning lines on the big board, more
                than any other. The corners are part of three, and the edges
                only two.
              </p>
            </div>
            <div className="tip">
              <Glyph mark="O" />
              <h3>Lose a small board to win the war</h3>
              <p>
                Sometimes the right move gives up a small board because it
                sends your opponent somewhere harmless, or sets up two threats
                at once. The big board is what counts.
              </p>
            </div>
          </div>
        </section>

        <section className="guide-section">
          <h2>Frequently asked questions</h2>
          <div className="faq">
            {FAQ.map((f) => (
              <details key={f.q}>
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="cta frame">
          <div>
            <p className="eyebrow">Ready</p>
            <h2 className="cta-title">
              Put it into <span className="x">practice</span>.
            </h2>
          </div>
          <div className="cta-actions">
            <Link to="/create-room?mode=bot" className="btn btn-primary">
              ▶ Play the AI
            </Link>
            <Link to="/create-room" className="btn">
              ⇄ Challenge a friend
            </Link>
          </div>
        </section>
      </article>

      <script
        type="application/ld+json"
        // FAQ structured data, generated from the same list shown above.
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: FAQ.map((f) => ({
              "@type": "Question",
              name: f.q,
              acceptedAnswer: { "@type": "Answer", text: f.a },
            })),
          }),
        }}
      />
    </Shell>
  );
};

export default HowToPlay;
