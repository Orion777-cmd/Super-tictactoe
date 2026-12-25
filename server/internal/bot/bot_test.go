package bot

import (
	"context"
	"math/rand/v2"
	"testing"

	"github.com/Orion777-cmd/Super-tictactoe/server/internal/game"
)

func TestDifficultyIterations(t *testing.T) {
	for _, d := range []Difficulty{Easy, Medium, Hard} {
		if n, ok := d.Iterations(); !ok || n <= 0 {
			t.Errorf("%s: Iterations() = %d, %v", d, n, ok)
		}
	}
	if _, ok := Difficulty("impossible").Iterations(); ok {
		t.Error("unknown difficulty accepted")
	}
}

func TestTakesWinningMove(t *testing.T) {
	s := game.New()
	s.Boards[0], s.Boards[1] = game.XWins, game.XWins
	s.Cells[2] = [9]game.Player{game.X, game.X, game.None, game.O, game.O}
	s.Active = game.AnyBoard
	rng := rand.New(rand.NewPCG(1, 2))

	got := Choose(context.Background(), s, 10, rng)
	if want := (game.Move{Board: 2, Cell: 2}); got != want {
		t.Fatalf("Choose = %v, want the winning move %v", got, want)
	}
}

// TestPlaysFullGamesLegally pits two bots against each other and checks every
// move they pick is legal until the game ends.
func TestPlaysFullGamesLegally(t *testing.T) {
	rng := rand.New(rand.NewPCG(3, 4))
	for g := 0; g < 5; g++ {
		s := game.New()
		for turns := 0; s.Result == game.Open; turns++ {
			if turns > 81 {
				t.Fatal("game did not end within 81 moves")
			}
			m := Choose(context.Background(), s, 200, rng)
			if err := s.Play(m); err != nil {
				t.Fatalf("game %d: bot chose illegal move %v: %v", g, m, err)
			}
		}
	}
}

// TestStrongerBotWins checks the search actually helps: a medium bot should
// beat a bot that plays randomly in nearly every game.
func TestStrongerBotWins(t *testing.T) {
	if testing.Short() {
		t.Skip("slow")
	}
	rng := rand.New(rand.NewPCG(5, 6))
	wins := 0
	const games = 10
	for g := 0; g < games; g++ {
		s := game.New()
		botSide := game.X
		if g%2 == 1 {
			botSide = game.O
		}
		for s.Result == game.Open {
			var m game.Move
			if s.Next == botSide {
				m = Choose(context.Background(), s, 1_000, rng)
			} else {
				moves := s.LegalMoves(nil)
				m = moves[rng.IntN(len(moves))]
			}
			if err := s.Play(m); err != nil {
				t.Fatal(err)
			}
		}
		if s.Result == winOutcome(botSide) {
			wins++
		}
	}
	if wins < 8 {
		t.Fatalf("search bot won %d/%d games against random play, want at least 8", wins, games)
	}
}

func TestStopsWhenCancelled(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	s := game.New()
	m := Choose(ctx, s, 1_000_000, rand.New(rand.NewPCG(7, 8)))
	if err := s.Check(m); err != nil {
		t.Fatalf("cancelled search returned illegal move %v: %v", m, err)
	}
}
