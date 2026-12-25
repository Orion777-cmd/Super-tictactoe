package server

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/coder/websocket"

	"github.com/Orion777-cmd/Super-tictactoe/server/internal/room"
)

func newTestServer(t *testing.T) *httptest.Server {
	t.Helper()
	rooms := room.NewManager(room.Config{IdleTimeout: time.Minute})
	log := slog.New(slog.NewTextHandler(io.Discard, nil))
	ts := httptest.NewServer(New(rooms, []string{"*"}, log).Handler())
	t.Cleanup(ts.Close)
	return ts
}

func post(t *testing.T, url, body string, want int) room.Ticket {
	t.Helper()
	resp, err := http.Post(url, "application/json", bytes.NewBufferString(body))
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != want {
		b, _ := io.ReadAll(resp.Body)
		t.Fatalf("POST %s: status %d, want %d: %s", url, resp.StatusCode, want, b)
	}
	var tk room.Ticket
	_ = json.NewDecoder(resp.Body).Decode(&tk)
	return tk
}

type wireState struct {
	Type    string `json:"type"`
	Message string `json:"message"`
	You     string `json:"you"`
	Game    struct {
		Cells  [9][9]string `json:"cells"`
		Boards [9]string    `json:"boards"`
		Next   string       `json:"next"`
		Active int          `json:"active"`
		Result string       `json:"result"`
	} `json:"game"`
}

func dial(t *testing.T, ts *httptest.Server, tk room.Ticket) *websocket.Conn {
	t.Helper()
	url := "ws" + strings.TrimPrefix(ts.URL, "http") + "/ws?room=" + tk.RoomID + "&token=" + tk.Token
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	conn, _, err := websocket.Dial(ctx, url, nil)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { conn.CloseNow() })
	return conn
}

func read(t *testing.T, conn *websocket.Conn) wireState {
	t.Helper()
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	_, data, err := conn.Read(ctx)
	if err != nil {
		t.Fatal(err)
	}
	var msg wireState
	if err := json.Unmarshal(data, &msg); err != nil {
		t.Fatal(err)
	}
	return msg
}

func send(t *testing.T, conn *websocket.Conn, v any) {
	t.Helper()
	b, _ := json.Marshal(v)
	if err := conn.Write(context.Background(), websocket.MessageText, b); err != nil {
		t.Fatal(err)
	}
}

// TestPlayFullBotGame plays a whole game against the easy bot over a real
// socket, always taking the first legal move, and checks it ends.
func TestPlayFullBotGame(t *testing.T) {
	ts := newTestServer(t)
	tk := post(t, ts.URL+"/api/rooms", `{"mode":"bot","difficulty":"easy","name":"Ann"}`, http.StatusCreated)
	if tk.Seat != "X" || tk.Token == "" {
		t.Fatalf("ticket = %+v", tk)
	}
	conn := dial(t, ts, tk)

	for moves := 0; moves < 100; moves++ {
		st := read(t, conn)
		if st.Type == "error" {
			t.Fatalf("server error: %s", st.Message)
		}
		if st.Type != "state" {
			continue
		}
		if st.Game.Result != "" {
			return // game over
		}
		if st.Game.Next != st.You {
			continue // bot is thinking
		}
		board, cell := firstLegal(st)
		send(t, conn, map[string]any{"type": "move", "board": board, "cell": cell})
	}
	t.Fatal("game did not finish")
}

func firstLegal(st wireState) (int, int) {
	for b := 0; b < 9; b++ {
		if st.Game.Active != -1 && b != st.Game.Active {
			continue
		}
		if st.Game.Boards[b] != "" {
			continue
		}
		for c := 0; c < 9; c++ {
			if st.Game.Cells[b][c] == "" {
				return b, c
			}
		}
	}
	return -1, -1
}

func TestIllegalMoveReturnsError(t *testing.T) {
	ts := newTestServer(t)
	tk := post(t, ts.URL+"/api/rooms", `{"mode":"pvp","name":"Ann"}`, http.StatusCreated)
	conn := dial(t, ts, tk)
	read(t, conn) // initial state

	send(t, conn, map[string]any{"type": "move", "board": 0, "cell": 0})
	for {
		st := read(t, conn)
		if st.Type == "error" {
			if !strings.Contains(st.Message, "opponent") {
				t.Fatalf("error = %q, want the waiting-for-opponent error", st.Message)
			}
			return
		}
	}
}

func TestJoinAndSpectate(t *testing.T) {
	ts := newTestServer(t)
	host := post(t, ts.URL+"/api/rooms", `{"mode":"pvp","name":"Ann"}`, http.StatusCreated)
	lower := strings.ToLower(host.RoomID) // codes are case-insensitive
	guest := post(t, ts.URL+"/api/rooms/"+lower+"/join", `{"name":"Ben"}`, http.StatusOK)
	if guest.Seat != "O" {
		t.Fatalf("guest seat = %q, want O", guest.Seat)
	}
	spec := post(t, ts.URL+"/api/rooms/"+host.RoomID+"/join", `{"name":"Cat"}`, http.StatusOK)
	if spec.Seat != "" {
		t.Fatalf("third person seat = %q, want spectator", spec.Seat)
	}
	post(t, ts.URL+"/api/rooms/NOPE00/join", `{}`, http.StatusNotFound)
}

func TestBadRequests(t *testing.T) {
	ts := newTestServer(t)
	post(t, ts.URL+"/api/rooms", `not json`, http.StatusBadRequest)
	post(t, ts.URL+"/api/rooms", `{"mode":"chess"}`, http.StatusBadRequest)
	post(t, ts.URL+"/api/rooms", `{"mode":"bot","difficulty":"impossible"}`, http.StatusBadRequest)
}

func TestCORS(t *testing.T) {
	rooms := room.NewManager(room.Config{})
	log := slog.New(slog.NewTextHandler(io.Discard, nil))
	h := New(rooms, []string{"*.vercel.app"}, log).Handler()

	for origin, allowed := range map[string]bool{
		"https://super-tictactoe.vercel.app": true,
		"https://evil.example.com":           false,
	} {
		req := httptest.NewRequest(http.MethodOptions, "/api/rooms", nil)
		req.Header.Set("Origin", origin)
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, req)
		got := rec.Header().Get("Access-Control-Allow-Origin") == origin
		if got != allowed {
			t.Errorf("origin %s: allowed = %v, want %v", origin, got, allowed)
		}
	}
}

func TestStatsEndpoint(t *testing.T) {
	ts := newTestServer(t)
	post(t, ts.URL+"/api/rooms", `{"mode":"bot","difficulty":"easy"}`, http.StatusCreated)
	resp, err := http.Get(ts.URL + "/api/stats")
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	var s struct {
		GamesStarted int `json:"gamesStarted"`
		RoomsOpen    int `json:"roomsOpen"`
		VsBot        map[string]struct {
			HumanWins int `json:"humanWins"`
		} `json:"vsBot"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&s); err != nil {
		t.Fatal(err)
	}
	if s.GamesStarted != 1 || s.RoomsOpen != 1 {
		t.Fatalf("stats = %+v, want 1 game started and 1 room open", s)
	}
	if _, ok := s.VsBot["hard"]; !ok {
		t.Fatal("vsBot is missing the hard difficulty")
	}
}
