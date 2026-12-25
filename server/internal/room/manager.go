package room

import (
	"crypto/rand"
	"encoding/hex"
	"errors"
	"sync"
	"time"

	"github.com/Orion777-cmd/Super-tictactoe/server/internal/bot"
	"github.com/Orion777-cmd/Super-tictactoe/server/internal/game"
)

var (
	ErrNotFound      = errors.New("room not found")
	ErrBadMode       = errors.New(`mode must be "pvp" or "bot"`)
	ErrBadDifficulty = errors.New(`difficulty must be "easy", "medium" or "hard"`)
	ErrTooManyRooms  = errors.New("the server is full, try again later")
)

// Ticket is what a player gets for creating or joining a room: the token
// identifies their seat when they connect or reconnect.
type Ticket struct {
	RoomID string `json:"roomId"`
	Token  string `json:"token,omitempty"`
	Seat   string `json:"seat"` // "X", "O", or "" for spectators
}

// Config tunes a Manager.
type Config struct {
	TurnTimeout time.Duration // 0 disables turn timers
	IdleTimeout time.Duration // rooms with nobody connected are removed after this
	MaxRooms    int
}

// Manager owns every room on this server. Rooms live in memory.
type Manager struct {
	cfg   Config
	mu    sync.Mutex
	rooms map[string]*Room
	stats *Stats
}

func NewManager(cfg Config) *Manager {
	if cfg.MaxRooms <= 0 {
		cfg.MaxRooms = 10_000
	}
	return &Manager{cfg: cfg, rooms: make(map[string]*Room), stats: newStats()}
}

// Create opens a room and seats the host as X.
func (m *Manager) Create(mode Mode, d bot.Difficulty, name string) (Ticket, error) {
	switch mode {
	case PvP:
		d = ""
	case Bot:
		if _, ok := d.Iterations(); !ok {
			return Ticket{}, ErrBadDifficulty
		}
	default:
		return Ticket{}, ErrBadMode
	}

	m.mu.Lock()
	if len(m.rooms) >= m.cfg.MaxRooms {
		m.mu.Unlock()
		return Ticket{}, ErrTooManyRooms
	}
	var id string
	for {
		id = roomID()
		if _, taken := m.rooms[id]; !taken {
			break
		}
	}
	r := newRoom(id, mode, d, m.cfg.TurnTimeout, m.stats)
	m.rooms[id] = r
	m.mu.Unlock()

	token := randomToken()
	r.sit(game.X, name, token)
	return Ticket{RoomID: id, Token: token, Seat: "X"}, nil
}

// Join takes the open seat in a PvP room, or returns a spectator ticket if
// there isn't one.
func (m *Manager) Join(id, name string) (Ticket, error) {
	r, err := m.Get(id)
	if err != nil {
		return Ticket{}, err
	}
	// openSeat and sit are separate locks, so recheck under the manager lock
	// to stop two people grabbing the same seat.
	m.mu.Lock()
	defer m.mu.Unlock()
	if !r.openSeat() {
		return Ticket{RoomID: id}, nil
	}
	token := randomToken()
	r.sit(game.O, name, token)
	return Ticket{RoomID: id, Token: token, Seat: "O"}, nil
}

// Get looks up a room by its ID.
func (m *Manager) Get(id string) (*Room, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	r, ok := m.rooms[id]
	if !ok {
		return nil, ErrNotFound
	}
	return r, nil
}

// Stats returns game statistics since the server started.
func (m *Manager) Stats() StatsSnapshot { return m.stats.Snapshot() }

// Count returns the number of open rooms.
func (m *Manager) Count() int {
	m.mu.Lock()
	defer m.mu.Unlock()
	return len(m.rooms)
}

// Sweep removes rooms nobody has been connected to for IdleTimeout.
func (m *Manager) Sweep(now time.Time) {
	m.mu.Lock()
	var stale []*Room
	for id, r := range m.rooms {
		if now.Sub(r.idleSince()) > m.cfg.IdleTimeout {
			stale = append(stale, r)
			delete(m.rooms, id)
		}
	}
	m.mu.Unlock()
	for _, r := range stale {
		r.Close()
	}
}

// RunJanitor calls Sweep every interval until stop is closed.
func (m *Manager) RunJanitor(interval time.Duration, stop <-chan struct{}) {
	t := time.NewTicker(interval)
	defer t.Stop()
	for {
		select {
		case now := <-t.C:
			m.Sweep(now)
		case <-stop:
			return
		}
	}
}

// roomID returns a short code that's easy to read aloud: no 0/O or 1/I.
func roomID() string {
	const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
	b := make([]byte, 6)
	_, _ = rand.Read(b)
	for i := range b {
		b[i] = alphabet[int(b[i])%len(alphabet)]
	}
	return string(b)
}

func randomToken() string {
	b := make([]byte, 16)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}
