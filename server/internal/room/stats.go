package room

import (
	"sync"
	"time"

	"github.com/Orion777-cmd/Super-tictactoe/server/internal/bot"
)

// Stats counts games across all rooms since the server started. It's kept
// in memory, so it resets on restart.
type Stats struct {
	mu      sync.Mutex
	started time.Time
	games   int // games begun, including rematches
	pvp     int
	moves   int
	bot     map[bot.Difficulty]*Record
	pvpDone int
}

// Record is how humans have fared against one bot difficulty.
type Record struct {
	HumanWins int `json:"humanWins"`
	BotWins   int `json:"botWins"`
	Draws     int `json:"draws"`
}

// StatsSnapshot is the public view of Stats.
type StatsSnapshot struct {
	Since         time.Time                 `json:"since"`
	GamesStarted  int                       `json:"gamesStarted"`
	GamesFinished int                       `json:"gamesFinished"`
	PvPGames      int                       `json:"pvpGames"`
	MovesPlayed   int                       `json:"movesPlayed"`
	VsBot         map[bot.Difficulty]Record `json:"vsBot"`
}

func newStats() *Stats {
	return &Stats{
		started: time.Now(),
		bot: map[bot.Difficulty]*Record{
			bot.Easy:   {},
			bot.Medium: {},
			bot.Hard:   {},
		},
	}
}

func (s *Stats) gameStarted(mode Mode) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.games++
	if mode == PvP {
		s.pvp++
	}
}

func (s *Stats) movePlayed() {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.moves++
}

// gameFinished records a result. For bot games, humanWon and botWon say who
// took it; neither means a draw.
func (s *Stats) gameFinished(mode Mode, d bot.Difficulty, humanWon, botWon bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if mode == PvP {
		s.pvpDone++
		return
	}
	rec, ok := s.bot[d]
	if !ok {
		return
	}
	switch {
	case humanWon:
		rec.HumanWins++
	case botWon:
		rec.BotWins++
	default:
		rec.Draws++
	}
}

// Snapshot returns a copy safe to serialise.
func (s *Stats) Snapshot() StatsSnapshot {
	s.mu.Lock()
	defer s.mu.Unlock()
	vs := make(map[bot.Difficulty]Record, len(s.bot))
	finished := s.pvpDone
	for d, r := range s.bot {
		vs[d] = *r
		finished += r.HumanWins + r.BotWins + r.Draws
	}
	return StatsSnapshot{
		Since:         s.started,
		GamesStarted:  s.games,
		GamesFinished: finished,
		PvPGames:      s.pvp,
		MovesPlayed:   s.moves,
		VsBot:         vs,
	}
}
