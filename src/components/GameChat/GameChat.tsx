import React, { useState, useRef, useEffect } from "react";
import { ChatMessage, Mark } from "../../types/protocol";
import "./GameChat.styles.css";

interface GameChatProps {
  messages: ChatMessage[];
  you: Mark; // "" for spectators, who can read but not send
  connected: boolean;
  onSend: (text: string) => void;
  className?: string;
}

const MAX_LENGTH = 300;

const formatTime = (at: number) =>
  new Date(at).toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });

const GameChat: React.FC<GameChatProps> = ({
  messages,
  you,
  connected,
  onSend,
  className = "",
}) => {
  const [newMessage, setNewMessage] = useState("");
  const [isExpanded, setIsExpanded] = useState(false);
  const [seen, setSeen] = useState(messages.length);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const unread = isExpanded ? 0 : messages.length - seen;

  useEffect(() => {
    if (isExpanded) {
      setSeen(messages.length);
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isExpanded]);

  useEffect(() => {
    if (isExpanded) inputRef.current?.focus();
  }, [isExpanded]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = newMessage.trim();
    if (!text) return;
    onSend(text);
    setNewMessage("");
  };

  const canSend = connected && you !== "";

  return (
    <div
      className={`game-chat ${className} ${
        isExpanded ? "expanded" : "collapsed"
      }`}
    >
      <div className="chat-header" onClick={() => setIsExpanded(!isExpanded)}>
        <div className="chat-title">
          <span className="chat-icon">💬</span>
          {isExpanded && <span>Chat</span>}
          {unread > 0 && <span className="chat-unread">{unread}</span>}
        </div>
        {isExpanded && <div className="chat-toggle">−</div>}
      </div>

      {isExpanded && (
        <div className="chat-content">
          <div className="chat-messages">
            {messages.length === 0 && (
              <div className="empty-chat">
                <span>No messages yet. Say hi!</span>
              </div>
            )}

            {messages.map((m) => (
              <div
                key={`${m.at}-${m.from}`}
                className={`chat-message ${
                  m.from === you ? "own-message" : "other-message"
                }`}
              >
                <div className="message-header">
                  <span className="message-icon">{m.from}</span>
                  <span className="message-username">{m.name}</span>
                  <span className="message-time">{formatTime(m.at)}</span>
                </div>
                <div className="message-content">{m.text}</div>
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>

          <form className="chat-input-form" onSubmit={handleSubmit}>
            <div className="chat-input-container">
              <input
                ref={inputRef}
                type="text"
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder={
                  you === "" ? "Spectators can't chat" : "Type a message..."
                }
                className="chat-input"
                maxLength={MAX_LENGTH}
                disabled={!canSend}
              />
              <button
                type="submit"
                className="send-button"
                disabled={!newMessage.trim() || !canSend}
              >
                Send
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default GameChat;
