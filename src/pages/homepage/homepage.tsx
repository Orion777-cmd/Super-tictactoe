import "./homepage.styles.css";
import { FaGamepad, FaRobot, FaUsers, FaEye } from "react-icons/fa";
import { Link } from "react-router-dom";
import Button from "../../components/button/button.component";
import ThemeButton from "../../components/themeButton/themeButton.component";
import TutorialTrigger from "../../components/TutorialTrigger/TutorialTrigger";

const HomePage = () => {
  return (
    <TutorialTrigger>
      <div className="homepage-container">
        {/* Header */}
        <header className="homepage-header">
          <div className="header-content">
            <div className="logo-section">
              <img src="/mainLogo.svg" alt="Main Logo" height={60} />
              <h1 className="logo-title">Super Tic Tac Toe</h1>
            </div>
          </div>
        </header>

        {/* Hero Section */}
        <section className="hero-section">
          <div className="hero-content">
            <h1 className="hero-title">Welcome to Super Tic Tac Toe</h1>
            <p className="hero-subtitle">
              Tic-tac-toe with a strategic twist. Play the computer right now,
              or send a friend a link. No account needed.
            </p>
            <div className="hero-actions">
              <Link to="/create-room?mode=bot" className="action-link">
                <Button label="Play vs Computer" onClick={() => {}} />
              </Link>
              <Link to="/create-room" className="action-link">
                <Button label="Play a Friend" onClick={() => {}} />
              </Link>
              <Link to="/join-room" className="action-link">
                <Button label="Join with Code" onClick={() => {}} />
              </Link>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section className="features-section">
          <h2 className="section-title">Game Features</h2>
          <div className="features-grid">
            <div className="feature-card">
              <FaGamepad className="feature-icon" />
              <h3>Strategic Gameplay</h3>
              <p>
                Nine boards in one. Every move decides where your opponent plays
                next, so you have to think ahead.
              </p>
            </div>
            <div className="feature-card">
              <FaRobot className="feature-icon" />
              <h3>Computer Opponent</h3>
              <p>
                Three difficulty levels powered by Monte Carlo tree search. The
                hard bot looks thousands of games ahead.
              </p>
            </div>
            <div className="feature-card">
              <FaUsers className="feature-icon" />
              <h3>Real-time Multiplayer</h3>
              <p>
                Share a link and play live with chat and rematches. Refresh or
                lose connection and you'll rejoin right where you left off.
              </p>
            </div>
            <div className="feature-card">
              <FaEye className="feature-icon" />
              <h3>Fair Play</h3>
              <p>
                The game server checks every move, so nobody can cheat. Anyone
                with the link can watch.
              </p>
            </div>
          </div>
        </section>

        {/* How to Play Section */}
        <section className="how-to-play-section">
          <h2 className="section-title">How to Play</h2>
          <div className="how-to-content">
            <div className="how-to-text">
              <h3>Master the Super Grid</h3>
              <p>
                Super Tic Tac Toe takes the classic game to the next level with
                a 3x3 grid of smaller Tic Tac Toe boards. Your move determines
                which board your opponent must play on next, creating a
                strategic layer of complexity.
              </p>
              <ul className="game-rules">
                <li>Win a small board to claim it for your symbol</li>
                <li>Win three small boards in a row to win the game</li>
                <li>Your move determines your opponent's next board</li>
                <li>Think ahead and plan your strategy carefully</li>
              </ul>
            </div>
            <div className="video-container">
              <iframe
                className="game-video"
                src="https://www.youtube.com/embed/_Na3a1ZrX7c"
                title="Super Tic Tac Toe Video"
                allowFullScreen
              ></iframe>
            </div>
          </div>
        </section>

        {/* Game Modes Section */}
        <section className="game-modes-section">
          <h2 className="section-title">Game Modes</h2>
          <div className="modes-grid">
            <div className="mode-card">
              <h3>vs Computer</h3>
              <p>Start instantly against an easy, medium or hard bot</p>
              <Link to="/create-room?mode=bot" className="mode-link">
                <Button label="Play Now" onClick={() => {}} />
              </Link>
            </div>
            <div className="mode-card">
              <h3>Private Room</h3>
              <p>Create a room and send the link to a friend</p>
              <Link to="/create-room" className="mode-link">
                <Button label="Create Room" onClick={() => {}} />
              </Link>
            </div>
          </div>
        </section>

        {/* Footer */}
        <footer className="homepage-footer">
          <div className="footer-content">
            <div className="footer-main">
              <p>&copy; 2026 Super Tic Tac Toe</p>
              <div className="footer-links">
                <a
                  href="https://github.com/Orion777-cmd/Super-tictactoe"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Source code
                </a>
              </div>
            </div>
            <div className="footer-built-by">
              <p>Built by Abiy Biru</p>
              <div className="footer-social">
                <a
                  href="https://github.com/orion777-cmd"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="social-link"
                >
                  <span>🐙</span> GitHub
                </a>
                <a
                  href="https://www.linkedin.com/in/abiy-biru-aa2ba3227/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="social-link"
                >
                  <span>💼</span> LinkedIn
                </a>
                <a href="mailto:abiy.biru78@gmail.com" className="social-link">
                  <span>📧</span> Email
                </a>
              </div>
            </div>
          </div>
        </footer>

        {/* Theme Button */}
        <div className="theme-button-container">
          <ThemeButton />
        </div>
      </div>
    </TutorialTrigger>
  );
};

export default HomePage;
