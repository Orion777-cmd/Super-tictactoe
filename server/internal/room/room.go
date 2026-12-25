// Package room runs game rooms: who sits where, whose turn it is, turn
// timers, the bot opponent, chat, and broadcasting state to everyone
// connected. The server is authoritative: clients only send intents (a move,
// a chat line) and every move is checked against the rules here.
package room

import (
	"context"
	"encoding/json"
	"errors"
	"math/rand/v2"
	"strings"
	"sync"
	"time"
	"unicode/utf8"

	"github.com/Orion777-cmd/Super-tictactoe/server/internal/bot"
	"github.com/Orion777-cmd/Super-tictactoe/server/internal/game"
)

// Mode is who the host plays against.
type Mode string

const (
	PvP Mode = "pvp"
	Bot Mode = "bot"
)

const (
	maxChatLen    = 300
	maxNameLen    = 24
	chatHistory   = 50
	botThinkLimit = 3 * time.Second
	sendBuffer    = 32
)

var (
	ErrNotYourTurn = errors.New("it's not your turn")
	ErrSpectator   = errors.New("spectators can't play")
	ErrNoOpponent  = errors.New("waiting for an opponent to join")
	ErrEmptyChat   = errors.New("message is empty")
	ErrClosed      = errors.New("this room has closed")
)

// Client is one live connection. The transport layer reads from Send and
// writes each message to the socket; the room closes Send when it drops the
// client.
type Client struct {
	Seat game.Player // None for spectators
	Send chan []byte
}

func newClient(seat game.Player) *Client {
	return &Client{Seat: seat, Send: make(chan []byte, sendBuffer)}
}

// seat is X or O. A player may have several connections open at once (two
// tabs, or a reconnect that races the old socket closing); all of them get
// updates and any of them can move.
type seat struct {
	token   string
	name    string
	isBot   bool
	clients map[*Client]struct{}
}

// Room is a single game plus the people watching it.
type Room struct {
	ID         string
	Mode       Mode
	Difficulty bot.Difficulty

	mu          sync.Mutex
	state       game.State
	version     int     // bumped on every state change, so stale bot moves are dropped
	seats       [3]seat // indexed by game.Player; seats[0] is unused
	spectators  map[*Client]struct{}
	chat        []chatMessage
	rematch     [3]bool
	turnTimeout time.Duration
	turnTimer   *time.Timer
	deadline    time.Time
	lastActive  time.Time
	rng         *rand.Rand
	closed      bool
	stats       *Stats
	recorded    bool // this game's result has been counted in stats
}

func newRoom(id string, mode Mode, d bot.Difficulty, turnTimeout time.Duration, stats *Stats) *Room {
	r := &Room{
		ID:          id,
		Mode:        mode,
		Difficulty:  d,
		state:       game.New(),
		spectators:  make(map[*Client]struct{}),
		turnTimeout: turnTimeout,
		lastActive:  time.Now(),
		rng:         rand.New(rand.NewPCG(rand.Uint64(), rand.Uint64())),
		stats:       stats,
	}
	if mode == Bot {
		r.seats[game.O] = seat{name: "Bot (" + string(d) + ")", isBot: true}
		stats.gameStarted(Bot)
	}
	return r
}

// cleanName trims a display name and falls back to def.
func cleanName(name, def string) string {
	name = strings.TrimSpace(name)
	if name == "" {
		return def
	}
	if utf8.RuneCountInString(name) > maxNameLen {
		name = string([]rune(name)[:maxNameLen])
	}
	return name
}

// sit claims p's seat with a fresh token.
func (r *Room) sit(p game.Player, name, token string) {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.seats[p] = seat{token: token, name: cleanName(name, "Player "+p.String())}
	r.touch()
	if p == game.O {
		r.stats.gameStarted(PvP)
		r.resetTimerLocked() // both players are here: start the clock
	}
	r.broadcastLocked()
}

// openSeat reports whether a human can still take the O seat.
func (r *Room) openSeat() bool {
	r.mu.Lock()
	defer r.mu.Unlock()
	return r.Mode == PvP && r.seats[game.O].token == ""
}

// Connect attaches a connection. A token that matches a seat reconnects that
// player; anything else joins as a spectator.
func (r *Room) Connect(token string) (*Client, error) {
	r.mu.Lock()
	defer r.mu.Unlock()
	if r.closed {
		return nil, ErrClosed
	}
	r.touch()

	for _, p := range []game.Player{game.X, game.O} {
		s := &r.seats[p]
		if token != "" && s.token == token {
			c := newClient(p)
			if s.clients == nil {
				s.clients = make(map[*Client]struct{})
			}
			s.clients[c] = struct{}{}
			r.sendChatHistoryLocked(c)
			r.broadcastLocked()
			return c, nil
		}
	}
	c := newClient(game.None)
	r.spectators[c] = struct{}{}
	r.sendChatHistoryLocked(c)
	r.broadcastLocked() // everyone sees the spectator count change
	return c, nil
}

// Disconnect detaches c. The seat stays reserved so the player can reconnect.
func (r *Room) Disconnect(c *Client) {
	r.mu.Lock()
	defer r.mu.Unlock()
	if c.Seat == game.None {
		if _, ok := r.spectators[c]; ok {
			delete(r.spectators, c)
			close(c.Send)
			r.broadcastLocked()
		}
		return
	}
	s := &r.seats[c.Seat]
	if _, ok := s.clients[c]; ok {
		delete(s.clients, c)
		close(c.Send)
		r.broadcastLocked()
	}
}

// Move plays m for c's seat.
func (r *Room) Move(c *Client, m game.Move) error {
	r.mu.Lock()
	defer r.mu.Unlock()
	if c.Seat == game.None {
		return ErrSpectator
	}
	if r.seats[game.O].token == "" && !r.seats[game.O].isBot {
		return ErrNoOpponent
	}
	if r.state.Next != c.Seat {
		return ErrNotYourTurn
	}
	if err := r.state.Play(m); err != nil {
		return err
	}
	r.stats.movePlayed()
	r.afterMoveLocked()
	return nil
}

// afterMoveLocked runs after any state change: it resets the turn clock,
// schedules the bot if it's the bot's turn, and broadcasts.
func (r *Room) afterMoveLocked() {
	r.version++
	r.touch()
	r.rematch = [3]bool{}
	r.resetTimerLocked()
	r.recordResultLocked()
	if r.state.Result == game.Open && r.seats[r.state.Next].isBot {
		go r.playBot(r.version, r.state)
	}
	r.broadcastLocked()
}

func (r *Room) playBot(version int, s game.State) {
	n, _ := r.Difficulty.Iterations()
	ctx, cancel := context.WithTimeout(context.Background(), botThinkLimit)
	defer cancel()

	r.mu.Lock()
	rng := rand.New(rand.NewPCG(r.rng.Uint64(), r.rng.Uint64()))
	r.mu.Unlock()

	m := bot.Choose(ctx, s, n, rng)

	r.mu.Lock()
	defer r.mu.Unlock()
	if r.closed || r.version != version {
		return // the game moved on (rematch, timeout) while we were thinking
	}
	if err := r.state.Play(m); err != nil {
		return
	}
	r.stats.movePlayed()
	r.afterMoveLocked()
}

// resetTimerLocked starts the clock for the player to move. Bots and
// bot rooms aren't timed: there's nobody to wait for.
func (r *Room) resetTimerLocked() {
	if r.turnTimer != nil {
		r.turnTimer.Stop()
		r.turnTimer = nil
	}
	r.deadline = time.Time{}
	if r.turnTimeout <= 0 || r.Mode == Bot || r.state.Result != game.Open {
		return
	}
	if r.seats[game.O].token == "" {
		return // no opponent yet
	}
	version := r.version
	r.deadline = time.Now().Add(r.turnTimeout)
	r.turnTimer = time.AfterFunc(r.turnTimeout, func() {
		r.mu.Lock()
		defer r.mu.Unlock()
		if r.closed || r.version != version {
			return
		}
		r.state.Forfeit(r.state.Next)
		r.afterMoveLocked()
	})
}

// Chat sends a message from c's seat to everyone in the room.
func (r *Room) Chat(c *Client, text string) error {
	text = strings.TrimSpace(text)
	if text == "" {
		return ErrEmptyChat
	}
	if utf8.RuneCountInString(text) > maxChatLen {
		text = string([]rune(text)[:maxChatLen])
	}
	r.mu.Lock()
	defer r.mu.Unlock()
	if c.Seat == game.None {
		return ErrSpectator
	}
	msg := chatMessage{
		Type: "chat",
		From: c.Seat.String(),
		Name: r.seats[c.Seat].name,
		Text: text,
		At:   time.Now().UnixMilli(),
	}
	r.chat = append(r.chat, msg)
	if len(r.chat) > chatHistory {
		r.chat = r.chat[len(r.chat)-chatHistory:]
	}
	r.touch()
	r.sendAllLocked(mustJSON(msg))
	return nil
}

// Rematch records that c wants to play again. The board resets once both
// humans agree (immediately in bot rooms), and the players swap sides.
func (r *Room) Rematch(c *Client) error {
	r.mu.Lock()
	defer r.mu.Unlock()
	if c.Seat == game.None {
		return ErrSpectator
	}
	if r.state.Result == game.Open {
		return errors.New("the game is still in progress")
	}
	r.rematch[c.Seat] = true
	other := c.Seat.Opponent()
	if !r.rematch[other] && !r.seats[other].isBot {
		r.broadcastLocked()
		return nil
	}
	// Swap seats so the other player moves first next game.
	r.seats[game.X], r.seats[game.O] = r.seats[game.O], r.seats[game.X]
	for _, p := range []game.Player{game.X, game.O} {
		for cl := range r.seats[p].clients {
			cl.Seat = p
		}
	}
	r.state = game.New()
	r.recorded = false
	r.stats.gameStarted(r.Mode)
	r.afterMoveLocked()
	return nil
}

// recordResultLocked counts a finished game once.
func (r *Room) recordResultLocked() {
	if r.recorded || r.state.Result == game.Open {
		return
	}
	r.recorded = true
	var humanWon, botWon bool
	switch r.state.Result {
	case game.XWins, game.OWins:
		winner := game.X
		if r.state.Result == game.OWins {
			winner = game.O
		}
		botWon = r.seats[winner].isBot
		humanWon = !botWon
	}
	r.stats.gameFinished(r.Mode, r.Difficulty, humanWon, botWon)
}

// Close stops timers and disconnects everyone.
func (r *Room) Close() {
	r.mu.Lock()
	defer r.mu.Unlock()
	if r.closed {
		return
	}
	r.closed = true
	if r.turnTimer != nil {
		r.turnTimer.Stop()
	}
	for _, p := range []game.Player{game.X, game.O} {
		for c := range r.seats[p].clients {
			close(c.Send)
		}
		r.seats[p].clients = nil
	}
	for c := range r.spectators {
		close(c.Send)
	}
	r.spectators = nil
}

func (r *Room) idleSince() time.Time {
	r.mu.Lock()
	defer r.mu.Unlock()
	for _, p := range []game.Player{game.X, game.O} {
		if len(r.seats[p].clients) > 0 {
			return time.Now()
		}
	}
	if len(r.spectators) > 0 {
		return time.Now()
	}
	return r.lastActive
}

func (r *Room) touch() { r.lastActive = time.Now() }

// --- wire format ---

type playerView struct {
	Name      string `json:"name"`
	Connected bool   `json:"connected"`
	IsBot     bool   `json:"isBot"`
	Joined    bool   `json:"joined"`
}

type gameView struct {
	Cells    [9][9]string `json:"cells"`
	Boards   [9]string    `json:"boards"`
	Next     string       `json:"next"`
	Active   int          `json:"active"`
	Result   string       `json:"result"`
	Last     *game.Move   `json:"last"`
	Deadline *int64       `json:"deadline"`
}

type stateMessage struct {
	Type       string                `json:"type"`
	RoomID     string                `json:"roomId"`
	Mode       Mode                  `json:"mode"`
	Difficulty bot.Difficulty        `json:"difficulty,omitempty"`
	You        string                `json:"you"`
	Players    map[string]playerView `json:"players"`
	Game       gameView              `json:"game"`
	Rematch    []string              `json:"rematch"`
	Spectators int                   `json:"spectators"`
}

type chatMessage struct {
	Type string `json:"type"`
	From string `json:"from"`
	Name string `json:"name"`
	Text string `json:"text"`
	At   int64  `json:"at"`
}

// ErrorMessage is sent to a single client when its request is rejected.
func ErrorMessage(err error) []byte {
	return mustJSON(struct {
		Type    string `json:"type"`
		Message string `json:"message"`
	}{"error", err.Error()})
}

func (r *Room) viewLocked(you game.Player) stateMessage {
	s := &r.state
	var g gameView
	for b := 0; b < 9; b++ {
		for c := 0; c < 9; c++ {
			g.Cells[b][c] = s.Cells[b][c].String()
		}
		g.Boards[b] = s.Boards[b].String()
	}
	g.Next = s.Next.String()
	g.Active = s.Active
	g.Result = s.Result.String()
	g.Last = s.Last
	if !r.deadline.IsZero() {
		ms := r.deadline.UnixMilli()
		g.Deadline = &ms
	}

	players := make(map[string]playerView, 2)
	for _, p := range []game.Player{game.X, game.O} {
		st := r.seats[p]
		players[p.String()] = playerView{
			Name:      st.name,
			Connected: st.isBot || len(st.clients) > 0,
			IsBot:     st.isBot,
			Joined:    st.isBot || st.token != "",
		}
	}
	var rematch []string
	for _, p := range []game.Player{game.X, game.O} {
		if r.rematch[p] {
			rematch = append(rematch, p.String())
		}
	}
	return stateMessage{
		Type:       "state",
		RoomID:     r.ID,
		Mode:       r.Mode,
		Difficulty: r.Difficulty,
		You:        you.String(),
		Players:    players,
		Game:       g,
		Rematch:    rematch,
		Spectators: len(r.spectators),
	}
}

func (r *Room) sendStateLocked(c *Client) {
	trySend(c, mustJSON(r.viewLocked(c.Seat)))
}

func (r *Room) broadcastLocked() {
	for _, p := range []game.Player{game.X, game.O} {
		for c := range r.seats[p].clients {
			r.sendStateLocked(c)
		}
	}
	if len(r.spectators) > 0 {
		msg := mustJSON(r.viewLocked(game.None))
		for c := range r.spectators {
			trySend(c, msg)
		}
	}
}

func (r *Room) sendAllLocked(msg []byte) {
	for _, p := range []game.Player{game.X, game.O} {
		for c := range r.seats[p].clients {
			trySend(c, msg)
		}
	}
	for c := range r.spectators {
		trySend(c, msg)
	}
}

func (r *Room) sendChatHistoryLocked(c *Client) {
	for _, m := range r.chat {
		trySend(c, mustJSON(m))
	}
}

// trySend never blocks the room: a client too slow to keep up with
// sendBuffer messages misses updates and gets a fresh state on reconnect.
func trySend(c *Client, msg []byte) {
	select {
	case c.Send <- msg:
	default:
	}
}

func mustJSON(v any) []byte {
	b, err := json.Marshal(v)
	if err != nil {
		panic(err)
	}
	return b
}
