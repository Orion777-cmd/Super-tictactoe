// Package server exposes rooms over HTTP and WebSockets.
//
//	POST /api/rooms            create a room      {"mode":"pvp"|"bot","difficulty":"easy","name":"Ann"}
//	POST /api/rooms/{id}/join  join a room        {"name":"Ben"}
//	GET  /api/rooms/{id}       room summary
//	GET  /ws?room={id}&token=  live connection (no token: spectate)
//	GET  /api/stats            game statistics since the server started
//	GET  /healthz              liveness probe
package server

import (
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"github.com/coder/websocket"

	"github.com/Orion777-cmd/Super-tictactoe/server/internal/bot"
	"github.com/Orion777-cmd/Super-tictactoe/server/internal/game"
	"github.com/Orion777-cmd/Super-tictactoe/server/internal/room"
)

const (
	writeTimeout = 10 * time.Second
	pingInterval = 25 * time.Second
	maxMessage   = 4 << 10
	maxBody      = 4 << 10
)

// Server handles HTTP and WebSocket requests for a room manager.
type Server struct {
	rooms   *room.Manager
	origins []string
	log     *slog.Logger
}

// New returns a server. origins lists the browser origins allowed to call the
// API and open sockets, as host patterns (e.g. "localhost:5173",
// "*.vercel.app"); "*" allows any.
func New(rooms *room.Manager, origins []string, log *slog.Logger) *Server {
	return &Server{rooms: rooms, origins: origins, log: log}
}

// Handler returns the HTTP routes.
func (s *Server) Handler() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("POST /api/rooms", s.createRoom)
	mux.HandleFunc("POST /api/rooms/{id}/join", s.joinRoom)
	mux.HandleFunc("GET /api/rooms/{id}", s.getRoom)
	mux.HandleFunc("GET /ws", s.serveWS)
	mux.HandleFunc("GET /api/stats", func(w http.ResponseWriter, _ *http.Request) {
		writeJSON(w, http.StatusOK, struct {
			room.StatsSnapshot
			RoomsOpen int `json:"roomsOpen"`
		}{s.rooms.Stats(), s.rooms.Count()})
	})
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, _ *http.Request) {
		writeJSON(w, http.StatusOK, map[string]any{"ok": true, "rooms": s.rooms.Count()})
	})
	return s.cors(mux)
}

func (s *Server) createRoom(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Mode       room.Mode      `json:"mode"`
		Difficulty bot.Difficulty `json:"difficulty"`
		Name       string         `json:"name"`
	}
	if !readJSON(w, r, &req) {
		return
	}
	tk, err := s.rooms.Create(req.Mode, req.Difficulty, req.Name)
	if err != nil {
		status := http.StatusBadRequest
		if errors.Is(err, room.ErrTooManyRooms) {
			status = http.StatusServiceUnavailable
		}
		writeError(w, status, err)
		return
	}
	writeJSON(w, http.StatusCreated, tk)
}

func (s *Server) joinRoom(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Name string `json:"name"`
	}
	if !readJSON(w, r, &req) {
		return
	}
	tk, err := s.rooms.Join(roomParam(r.PathValue("id")), req.Name)
	if err != nil {
		writeError(w, http.StatusNotFound, err)
		return
	}
	writeJSON(w, http.StatusOK, tk)
}

func (s *Server) getRoom(w http.ResponseWriter, r *http.Request) {
	rm, err := s.rooms.Get(roomParam(r.PathValue("id")))
	if err != nil {
		writeError(w, http.StatusNotFound, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"roomId":     rm.ID,
		"mode":       rm.Mode,
		"difficulty": rm.Difficulty,
	})
}

// clientMessage is anything a browser can send over the socket.
type clientMessage struct {
	Type  string `json:"type"` // "move", "chat" or "rematch"
	Board int    `json:"board"`
	Cell  int    `json:"cell"`
	Text  string `json:"text"`
}

func (s *Server) serveWS(w http.ResponseWriter, r *http.Request) {
	rm, err := s.rooms.Get(roomParam(r.URL.Query().Get("room")))
	if err != nil {
		writeError(w, http.StatusNotFound, err)
		return
	}
	conn, err := websocket.Accept(w, r, &websocket.AcceptOptions{OriginPatterns: s.origins})
	if err != nil {
		return // Accept has already written the response
	}
	conn.SetReadLimit(maxMessage)

	client, err := rm.Connect(r.URL.Query().Get("token"))
	if err != nil {
		conn.Close(websocket.StatusGoingAway, err.Error())
		return
	}
	defer rm.Disconnect(client)
	s.log.Debug("client connected", "room", rm.ID, "seat", client.Seat.String())

	ctx, cancel := context.WithCancel(r.Context())
	defer cancel()
	go s.writeLoop(ctx, cancel, conn, client)

	for {
		_, data, err := conn.Read(ctx)
		if err != nil {
			return
		}
		var msg clientMessage
		if err := json.Unmarshal(data, &msg); err != nil {
			reply(ctx, conn, room.ErrorMessage(errors.New("malformed message")))
			continue
		}
		switch msg.Type {
		case "move":
			err = rm.Move(client, game.Move{Board: msg.Board, Cell: msg.Cell})
		case "chat":
			err = rm.Chat(client, msg.Text)
		case "rematch":
			err = rm.Rematch(client)
		default:
			err = errors.New("unknown message type")
		}
		if err != nil {
			reply(ctx, conn, room.ErrorMessage(err))
		}
	}
}

// writeLoop forwards room messages to the socket and keeps it alive with
// pings. It returns, and cancels the read loop, when the room closes the
// client's channel or a write fails.
func (s *Server) writeLoop(ctx context.Context, cancel context.CancelFunc, conn *websocket.Conn, c *room.Client) {
	defer cancel()
	ping := time.NewTicker(pingInterval)
	defer ping.Stop()
	for {
		select {
		case msg, ok := <-c.Send:
			if !ok {
				// The room dropped this client, which only happens when the
				// room itself closes.
				conn.Close(websocket.StatusGoingAway, "This room has closed.")
				return
			}
			if err := reply(ctx, conn, msg); err != nil {
				return
			}
		case <-ping.C:
			pctx, pcancel := context.WithTimeout(ctx, writeTimeout)
			err := conn.Ping(pctx)
			pcancel()
			if err != nil {
				return
			}
		case <-ctx.Done():
			return
		}
	}
}

func reply(ctx context.Context, conn *websocket.Conn, msg []byte) error {
	ctx, cancel := context.WithTimeout(ctx, writeTimeout)
	defer cancel()
	return conn.Write(ctx, websocket.MessageText, msg)
}

// cors allows the frontend, which is served from a different origin, to call
// the JSON API.
func (s *Server) cors(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if origin := r.Header.Get("Origin"); origin != "" && s.originAllowed(origin) {
			w.Header().Set("Access-Control-Allow-Origin", origin)
			w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
			w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
			w.Header().Add("Vary", "Origin")
		}
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func (s *Server) originAllowed(origin string) bool {
	host := origin
	if i := strings.Index(host, "://"); i >= 0 {
		host = host[i+3:]
	}
	for _, p := range s.origins {
		if p == "*" || p == host {
			return true
		}
		if strings.HasPrefix(p, "*.") && strings.HasSuffix(host, p[1:]) {
			return true
		}
	}
	return false
}

// roomParam normalises a room code typed by a person.
func roomParam(id string) string {
	return strings.ToUpper(strings.TrimSpace(id))
}

func readJSON(w http.ResponseWriter, r *http.Request, v any) bool {
	r.Body = http.MaxBytesReader(w, r.Body, maxBody)
	if err := json.NewDecoder(r.Body).Decode(v); err != nil {
		writeError(w, http.StatusBadRequest, errors.New("invalid JSON body"))
		return false
	}
	return true
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func writeError(w http.ResponseWriter, status int, err error) {
	writeJSON(w, status, map[string]string{"error": err.Error()})
}
