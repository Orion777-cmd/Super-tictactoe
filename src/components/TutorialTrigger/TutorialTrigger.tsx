import React, { useState, useEffect } from "react";
import GameTutorial from "../GameTutorial/GameTutorial";
import "./TutorialTrigger.styles.css";

const TUTORIAL_KEY = "sttt:tutorial-seen";

interface TutorialTriggerProps {
  children?: React.ReactNode;
}

const TutorialTrigger: React.FC<TutorialTriggerProps> = ({ children }) => {
  const [showTutorial, setShowTutorial] = useState(false);
  const [hasSeenTutorial, setHasSeenTutorial] = useState(false);

  useEffect(() => {
    try {
      setHasSeenTutorial(!!localStorage.getItem(TUTORIAL_KEY));
    } catch {
      // storage unavailable: show the trigger
    }
  }, []);

  const handleStartTutorial = () => {
    setShowTutorial(true);
  };

  const handleTutorialComplete = () => {
    setShowTutorial(false);
    setHasSeenTutorial(true);
    try {
      localStorage.setItem(TUTORIAL_KEY, "true");
    } catch {
      // ignore
    }
  };

  const handleTutorialClose = () => {
    setShowTutorial(false);
  };

  // Don't show tutorial trigger if user has already seen it
  if (hasSeenTutorial) {
    return <>{children}</>;
  }

  return (
    <>
      {children}

      {/* Tutorial trigger button */}
      <div className="tutorial-trigger">
        <button
          className="tutorial-trigger-btn"
          onClick={handleStartTutorial}
          title="Learn how to play"
        >
          <span className="tutorial-trigger-icon">🎓</span>
          <span className="tutorial-trigger-text">Tutorial</span>
        </button>
      </div>

      {/* Tutorial modal */}
      <GameTutorial
        isOpen={showTutorial}
        onClose={handleTutorialClose}
        onComplete={handleTutorialComplete}
      />
    </>
  );
};

export default TutorialTrigger;
