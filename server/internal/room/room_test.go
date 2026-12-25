package room

import (
	"encoding/json"
	"errors"
	"testing"
	"time"

	"github.com/Orion777-cmd/Super-tictactoe/server/internal/bot"
	"github.com/Orion777-cmd/Super-tictactoe/server/internal/game"
)

// nextState reads messages from c until a state message matching ok arrives.
func nextState(t *testing.T, c *Client, ok func(stateMessage) bool) stateMessage {
	t.Helper()
	timeout := time.After(5 * time.Second)
	for {
		select {
		case raw, open := <-c.Send:
			if !open {
				t.Fatal("client channel closed")
			}
			var msg stateMessage
			if err := json.Unmarshal(raw, &msg); err != nil {
				t.Fatal(err)
			}
			if msg.Type == "state" && ok(msg) {
				return msg
			}
		case <-timeout:
			t.Fatal("timed out waiting for state")
		}
	}
}

// drain discards messages already queued for c.
func drain(c *Client) {
	for {
		select {
		case <-c.Send:
		default:
			return
		}
	}
}

func connect(t *testing.T, m *Manager, tk Ticket) *Client {
	t.Helper()
	r, err := m.Get(tk.RoomID)
	if err != nil {
		t.Fatal(err)
	}
	c, err := r.Connect(tk.Token)
	if err != nil {
		t.Fatal(err)
	}
	return c
}

func pvpRoom(t *testing.T, cfg Config) (*Room, *Client, *Client) {
	t.Helper()
	m := NewManager(cfg)
	host, err := m.Create(PvP, "", "Ann")
	if err != nil {
		t.Fatal(err)
	}
	guest, err := m.Join(host.RoomID, "Ben")
	if err != nil {
		t.Fatal(err)
	}
	if guest.Seat != "O" {
		t.Fatalf("guest seat = %q, want O", guest.Seat)
	}
	r, _ := m.Get(host.RoomID)
	return r, connect(t, m, host), connect(t, m, guest)
}

func TestPvPTurns(t *testing.T) {
	r, x, o := pvpRoom(t, Config{})

	if err := r.Move(o, game.Move{Board: 0, Cell: 0}); !errors.Is(err, ErrNotYourTurn) {
		t.Fatalf("O moving first: err = %v, want ErrNotYourTurn", err)
	}
	if err := r.Move(x, game.Move{Board: 4, Cell: 4}); err != nil {
		t.Fatal(err)
	}
	st := nextState(t, o, func(s stateMessage) bool { return s.Game.Cells[4][4] == "X" })
	if st.You != "O" || st.Game.Next != "O" || st.Game.Active != 4 {
		t.Fatalf("after X's move O sees you=%q next=%q active=%d", st.You, st.Game.Next, st.Game.Active)
	}
	if err := r.Move(o, game.Move{Board: 0, Cell: 0}); !errors.Is(err, game.ErrWrongBoard) {
		t.Fatalf("O ignoring the active board: err = %v, want ErrWrongBoard", err)
	}
}

func TestCantMoveBeforeOpponentJoins(t *testing.T) {
	m := NewManager(Config{})
	tk, _ := m.Create(PvP, "", "Ann")
	r, _ := m.Get(tk.RoomID)
	x := connect(t, m, tk)
	if err := r.Move(x, game.Move{Board: 0, Cell: 0}); !errors.Is(err, ErrNoOpponent) {
		t.Fatalf("err = %v, want ErrNoOpponent", err)
	}
}

func TestThirdPersonSpectates(t *testing.T) {
	m := NewManager(Config{})
	host, _ := m.Create(PvP, "", "Ann")
	_, _ = m.Join(host.RoomID, "Ben")
	third, err := m.Join(host.RoomID, "Cat")
	if err != nil {
		t.Fatal(err)
	}
	if third.Seat != "" || third.Token != "" {
		t.Fatalf("third ticket = %+v, want a spectator ticket", third)
	}
	r, _ := m.Get(host.RoomID)
	spec := connect(t, m, third)
	if err := r.Move(spec, game.Move{Board: 0, Cell: 0}); !errors.Is(err, ErrSpectator) {
		t.Fatalf("spectator move: err = %v, want ErrSpectator", err)
	}
	if err := r.Chat(spec, "hi"); !errors.Is(err, ErrSpectator) {
		t.Fatalf("spectator chat: err = %v, want ErrSpectator", err)
	}
}

func TestReconnectKeepsSeat(t *testing.T) {
	m := NewManager(Config{})
	host, _ := m.Create(PvP, "", "Ann")
	guest, _ := m.Join(host.RoomID, "Ben")
	r, _ := m.Get(host.RoomID)
	x := connect(t, m, host)
	o := connect(t, m, guest)

	r.Disconnect(o)
	st := nextState(t, x, func(s stateMessage) bool { return !s.Players["O"].Connected })
	if !st.Players["O"].Joined {
		t.Fatal("O's seat was released on disconnect")
	}

	o2 := connect(t, m, guest)
	if o2.Seat != game.O {
		t.Fatalf("reconnected seat = %v, want O", o2.Seat)
	}
	nextState(t, x, func(s stateMessage) bool { return s.Players["O"].Connected })
}

func TestBotReplies(t *testing.T) {
	m := NewManager(Config{})
	tk, err := m.Create(Bot, bot.Easy, "Ann")
	if err != nil {
		t.Fatal(err)
	}
	r, _ := m.Get(tk.RoomID)
	x := connect(t, m, tk)
	drain(x)

	if err := r.Move(x, game.Move{Board: 4, Cell: 4}); err != nil {
		t.Fatal(err)
	}
	st := nextState(t, x, func(s stateMessage) bool { return s.Game.Next == "X" })
	if st.Game.Last == nil || st.Game.Last.Board != 4 {
		t.Fatalf("bot's reply %v is not in board 4", st.Game.Last)
	}
	if !st.Players["O"].IsBot {
		t.Fatal("O is not marked as a bot")
	}
}

func TestBadCreate(t *testing.T) {
	m := NewManager(Config{})
	if _, err := m.Create("chess", "", ""); !errors.Is(err, ErrBadMode) {
		t.Errorf("bad mode: err = %v", err)
	}
	if _, err := m.Create(Bot, "impossible", ""); !errors.Is(err, ErrBadDifficulty) {
		t.Errorf("bad difficulty: err = %v", err)
	}
}

func TestTurnTimeoutForfeits(t *testing.T) {
	_, x, _ := pvpRoom(t, Config{TurnTimeout: 50 * time.Millisecond})
	st := nextState(t, x, func(s stateMessage) bool { return s.Game.Result != "" })
	if st.Game.Result != "O" {
		t.Fatalf("result = %q, want O to win when X runs out of time", st.Game.Result)
	}
}

func TestRematchSwapsSides(t *testing.T) {
	r, x, o := pvpRoom(t, Config{})
	if err := r.Rematch(x); err == nil {
		t.Fatal("rematch allowed mid-game")
	}
	r.mu.Lock()
	r.state.Forfeit(game.O)
	r.mu.Unlock()

	if err := r.Rematch(x); err != nil {
		t.Fatal(err)
	}
	drain(o)
	if err := r.Rematch(o); err != nil {
		t.Fatal(err)
	}
	st := nextState(t, o, func(s stateMessage) bool { return s.Game.Result == "" })
	if st.You != "X" || st.Players["X"].Name != "Ben" {
		t.Fatalf("after rematch Ben sees you=%q, X=%q; want Ben to be X", st.You, st.Players["X"].Name)
	}
}

func TestChatTrimsAndBroadcasts(t *testing.T) {
	r, x, o := pvpRoom(t, Config{})
	if err := r.Chat(x, "   "); !errors.Is(err, ErrEmptyChat) {
		t.Fatalf("empty chat: err = %v", err)
	}
	if err := r.Chat(x, "  good luck  "); err != nil {
		t.Fatal(err)
	}
	timeout := time.After(2 * time.Second)
	for {
		select {
		case raw := <-o.Send:
			var msg chatMessage
			_ = json.Unmarshal(raw, &msg)
			if msg.Type == "chat" {
				if msg.Text != "good luck" || msg.Name != "Ann" || msg.From != "X" {
					t.Fatalf("chat = %+v", msg)
				}
				return
			}
		case <-timeout:
			t.Fatal("chat not delivered")
		}
	}
}

func TestSweepRemovesIdleRooms(t *testing.T) {
	m := NewManager(Config{IdleTimeout: time.Minute})
	tk, _ := m.Create(PvP, "", "Ann")
	m.Sweep(time.Now())
	if m.Count() != 1 {
		t.Fatal("fresh room was swept")
	}
	m.Sweep(time.Now().Add(2 * time.Minute))
	if _, err := m.Get(tk.RoomID); !errors.Is(err, ErrNotFound) {
		t.Fatal("idle room was not swept")
	}
}

// TestSecondConnectionDoesNotKickFirst covers a player with two tabs, and the
// race where a reconnect arrives before the old socket has closed: both
// connections stay live and either can move.
func TestSecondConnectionDoesNotKickFirst(t *testing.T) {
	m := NewManager(Config{})
	tk, _ := m.Create(Bot, bot.Easy, "Ann")
	r, _ := m.Get(tk.RoomID)
	tab1 := connect(t, m, tk)
	tab2 := connect(t, m, tk)

	r.Disconnect(tab1)
	if err := r.Move(tab2, game.Move{Board: 4, Cell: 4}); err != nil {
		t.Fatalf("second tab can't move after the first closed: %v", err)
	}
	st := nextState(t, tab2, func(s stateMessage) bool { return s.Game.Cells[4][4] == "X" })
	if !st.Players["X"].Connected {
		t.Fatal("X shown as disconnected while a tab is still open")
	}
}

func TestStatsCountGamesAndResults(t *testing.T) {
	m := NewManager(Config{})
	tk, _ := m.Create(Bot, bot.Hard, "Ann")
	r, _ := m.Get(tk.RoomID)
	x := connect(t, m, tk)

	r.mu.Lock()
	r.state.Forfeit(game.O) // the bot (O) loses
	r.afterMoveLocked()
	r.mu.Unlock()

	if err := r.Rematch(x); err != nil { // bot rooms rematch immediately
		t.Fatal(err)
	}

	host, _ := m.Create(PvP, "", "Cat")
	_, _ = m.Join(host.RoomID, "Dan")

	s := m.Stats()
	if s.GamesStarted != 3 {
		t.Errorf("GamesStarted = %d, want 3 (bot game, its rematch, PvP game)", s.GamesStarted)
	}
	if s.PvPGames != 1 {
		t.Errorf("PvPGames = %d, want 1", s.PvPGames)
	}
	if got := s.VsBot[bot.Hard]; got.HumanWins != 1 || got.BotWins != 0 {
		t.Errorf("vs hard = %+v, want one human win", got)
	}
	if s.GamesFinished != 1 {
		t.Errorf("GamesFinished = %d, want 1", s.GamesFinished)
	}
}

func TestStatsCountResultOnce(t *testing.T) {
	m := NewManager(Config{})
	tk, _ := m.Create(Bot, bot.Easy, "Ann")
	r, _ := m.Get(tk.RoomID)
	r.mu.Lock()
	r.state.Forfeit(game.X)
	r.afterMoveLocked()
	r.afterMoveLocked() // e.g. a later broadcast for the same finished game
	r.mu.Unlock()
	if got := m.Stats().VsBot[bot.Easy]; got.BotWins != 1 {
		t.Fatalf("vs easy = %+v, want exactly one bot win", got)
	}
}
