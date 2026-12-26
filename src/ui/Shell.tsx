import { Link } from "react-router-dom";
import MatrixRain from "./MatrixRain";
import { useSound } from "./sound";

interface ShellProps {
  children: React.ReactNode;
  status?: React.ReactNode; // right side of the top bar
  rain?: number; // background density, 0 to hide
  footer?: boolean;
}

export const BrandMark = () => (
  <span className="brand-mark" aria-hidden="true">
    {Array.from({ length: 9 }, (_, i) => (
      <i key={i} />
    ))}
  </span>
);

const Shell: React.FC<ShellProps> = ({
  children,
  status,
  rain = 1,
  footer = true,
}) => {
  const [soundOn, toggleSound] = useSound();
  return (
    <>
      {rain > 0 && (
        <div style={{ opacity: Math.min(1, 0.35 + rain * 0.65) }}>
          <MatrixRain density={rain} />
        </div>
      )}
      <div className="shell">
        <header className="topbar">
          <Link to="/" className="brand">
            <BrandMark />
            <span>
              Super<span className="x">/</span>TTT
            </span>
          </Link>
          <div className="topbar-right">
            {status}
            <Link to="/how-to-play" className="nav-link">
              How to play
            </Link>
            <button
              className="icon-btn"
              onClick={toggleSound}
              aria-pressed={soundOn}
              title="Toggle sound effects"
            >
              SFX {soundOn ? "ON" : "OFF"}
            </button>
          </div>
        </header>
        <main className="page">{children}</main>
        {footer && (
          <footer className="footer">
            <span>© 2026 Abiy Biru · Built with Go, WebSockets & MCTS</span>
            <nav>
              <a
                href="https://github.com/Orion777-cmd/Super-tictactoe"
                target="_blank"
                rel="noopener noreferrer"
              >
                Source
              </a>
              <a
                href="https://github.com/Orion777-cmd"
                target="_blank"
                rel="noopener noreferrer"
              >
                GitHub
              </a>
              <a
                href="https://www.linkedin.com/in/abiy-biru-aa2ba3227/"
                target="_blank"
                rel="noopener noreferrer"
              >
                LinkedIn
              </a>
            </nav>
          </footer>
        )}
      </div>
      <div className="crt" aria-hidden="true" />
    </>
  );
};

export default Shell;
