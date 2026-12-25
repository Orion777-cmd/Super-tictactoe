// Package bot picks moves for a computer opponent using Monte Carlo tree
// search (UCT with random playouts).
package bot

import (
	"context"
	"math"
	"math/rand/v2"

	"github.com/Orion777-cmd/Super-tictactoe/server/internal/game"
)

// Difficulty controls how many simulations the bot runs per move.
type Difficulty string

const (
	Easy   Difficulty = "easy"
	Medium Difficulty = "medium"
	Hard   Difficulty = "hard"
)

// Iterations returns the simulation budget for d, or false if d is unknown.
func (d Difficulty) Iterations() (int, bool) {
	switch d {
	case Easy:
		return 60, true
	case Medium:
		return 3_000, true
	case Hard:
		return 30_000, true
	}
	return 0, false
}

// exploration is the UCT exploration constant, sqrt(2).
var exploration = math.Sqrt2

type node struct {
	parent   *node
	move     game.Move
	mover    game.Player // the player who made move
	children []*node
	untried  []game.Move
	visits   float64
	wins     float64 // from mover's point of view; draws count as half
}

func newNode(parent *node, m game.Move, mover game.Player, s *game.State) *node {
	return &node{parent: parent, move: m, mover: mover, untried: s.LegalMoves(nil)}
}

func (n *node) selectChild() *node {
	logN := math.Log(n.visits)
	var best *node
	bestScore := math.Inf(-1)
	for _, c := range n.children {
		score := c.wins/c.visits + exploration*math.Sqrt(logN/c.visits)
		if score > bestScore {
			best, bestScore = c, score
		}
	}
	return best
}

// Choose returns a move for the player to move in s. It runs up to
// iterations simulations and stops early if ctx is cancelled. s must not be
// a finished game.
func Choose(ctx context.Context, s game.State, iterations int, rng *rand.Rand) game.Move {
	moves := s.LegalMoves(nil)
	if len(moves) == 1 {
		return moves[0]
	}
	// Take an immediate win without searching: cheap, and it keeps even the
	// easy bot from looking careless.
	for _, m := range moves {
		next := s
		_ = next.Play(m)
		if next.Result != game.Open && next.Result != game.Draw {
			return m
		}
	}

	root := newNode(nil, game.Move{}, s.Next.Opponent(), &s)
	buf := make([]game.Move, 0, 81)

	for i := 0; i < iterations; i++ {
		if i%256 == 0 && ctx.Err() != nil {
			break
		}
		n, state := root, s

		// Selection: descend while every child has been tried.
		for len(n.untried) == 0 && len(n.children) > 0 {
			n = n.selectChild()
			_ = state.Play(n.move)
		}

		// Expansion: add one untried move.
		if len(n.untried) > 0 {
			j := rng.IntN(len(n.untried))
			m := n.untried[j]
			n.untried[j] = n.untried[len(n.untried)-1]
			n.untried = n.untried[:len(n.untried)-1]
			mover := state.Next
			_ = state.Play(m)
			child := newNode(n, m, mover, &state)
			n.children = append(n.children, child)
			n = child
		}

		// Simulation: random playout to the end.
		for state.Result == game.Open {
			buf = state.LegalMoves(buf[:0])
			_ = state.Play(buf[rng.IntN(len(buf))])
		}

		// Backpropagation.
		for ; n != nil; n = n.parent {
			n.visits++
			switch state.Result {
			case game.Draw:
				n.wins += 0.5
			case winOutcome(n.mover):
				n.wins++
			}
		}
	}

	// Play the most visited move: more robust than the best average.
	var best *node
	for _, c := range root.children {
		if best == nil || c.visits > best.visits {
			best = c
		}
	}
	if best == nil {
		return moves[rng.IntN(len(moves))]
	}
	return best.move
}

func winOutcome(p game.Player) game.Outcome {
	if p == game.X {
		return game.XWins
	}
	return game.OWins
}
