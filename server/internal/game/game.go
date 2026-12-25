// Package game implements the rules of ultimate (super) tic-tac-toe.
//
// The board is nine small boards arranged in a 3x3 grid. A move is a
// (board, cell) pair. The cell you play in decides the board your opponent
// must play in next; if that board is already decided, they may play in any
// open board. A small board is decided once someone wins it or neither player
// can still win it. The game is won by taking three small boards in a line.
package game

import (
	"errors"
	"fmt"
)

// Player is a side, or None for an empty cell.
type Player uint8

const (
	None Player = iota
	X
	O
)

func (p Player) String() string {
	switch p {
	case X:
		return "X"
	case O:
		return "O"
	default:
		return ""
	}
}

// Opponent returns the other side.
func (p Player) Opponent() Player {
	if p == X {
		return O
	}
	return X
}

// Outcome is the result of a small board or of the whole game.
type Outcome uint8

const (
	Open Outcome = iota
	XWins
	OWins
	Draw
)

func (o Outcome) String() string {
	switch o {
	case XWins:
		return "X"
	case OWins:
		return "O"
	case Draw:
		return "draw"
	default:
		return ""
	}
}

// AnyBoard means the player to move may choose any open small board.
const AnyBoard = -1

// Move is a cell on one of the small boards, both indexed 0-8.
type Move struct {
	Board int `json:"board"`
	Cell  int `json:"cell"`
}

// State is a complete game position. It is a plain value, so copying it
// produces an independent position.
type State struct {
	Cells  [9][9]Player
	Boards [9]Outcome
	Next   Player
	Active int
	Result Outcome
	Last   *Move
}

// New returns the starting position. X moves first.
func New() State {
	return State{Next: X, Active: AnyBoard}
}

var (
	ErrGameOver    = errors.New("the game is over")
	ErrOutOfRange  = errors.New("board and cell must be between 0 and 8")
	ErrWrongBoard  = errors.New("you must play in the highlighted board")
	ErrBoardClosed = errors.New("that board is already decided")
	ErrOccupied    = errors.New("that cell is already taken")
)

// Check reports whether m is legal for the player to move.
func (s *State) Check(m Move) error {
	if s.Result != Open {
		return ErrGameOver
	}
	if m.Board < 0 || m.Board > 8 || m.Cell < 0 || m.Cell > 8 {
		return ErrOutOfRange
	}
	if s.Active != AnyBoard && m.Board != s.Active {
		return fmt.Errorf("%w (board %d)", ErrWrongBoard, s.Active)
	}
	if s.Boards[m.Board] != Open {
		return ErrBoardClosed
	}
	if s.Cells[m.Board][m.Cell] != None {
		return ErrOccupied
	}
	return nil
}

// Play applies m for the player to move.
func (s *State) Play(m Move) error {
	if err := s.Check(m); err != nil {
		return err
	}
	p := s.Next
	s.Cells[m.Board][m.Cell] = p
	s.Boards[m.Board] = evaluate(cellMarks(&s.Cells[m.Board]))
	if s.Boards[m.Cell] == Open {
		s.Active = m.Cell
	} else {
		s.Active = AnyBoard
	}
	s.Next = p.Opponent()
	last := m
	s.Last = &last

	s.Result = evaluate(boardMarks(&s.Boards))
	if s.Result == Open && len(s.LegalMoves(nil)) == 0 {
		s.Result = Draw
	}
	return nil
}

// Forfeit ends the game as a loss for p, for example when p runs out of
// time. It does nothing if the game is already over.
func (s *State) Forfeit(p Player) {
	if s.Result != Open {
		return
	}
	if p == X {
		s.Result = OWins
	} else {
		s.Result = XWins
	}
}

// LegalMoves appends every legal move to buf and returns it.
func (s *State) LegalMoves(buf []Move) []Move {
	if s.Result != Open {
		return buf
	}
	for b := 0; b < 9; b++ {
		if s.Active != AnyBoard && b != s.Active {
			continue
		}
		if s.Boards[b] != Open {
			continue
		}
		for c := 0; c < 9; c++ {
			if s.Cells[b][c] == None {
				buf = append(buf, Move{Board: b, Cell: c})
			}
		}
	}
	return buf
}

// mark is a square as seen by the three-in-a-row check: empty, owned by a
// player, or dead (a drawn small board, which nobody can use in a line).
type mark uint8

const (
	empty mark = iota
	markX
	markO
	dead
)

var lines = [8][3]int{
	{0, 1, 2}, {3, 4, 5}, {6, 7, 8},
	{0, 3, 6}, {1, 4, 7}, {2, 5, 8},
	{0, 4, 8}, {2, 4, 6},
}

// evaluate returns the outcome of a 3x3 grid. It reports Draw as soon as no
// line can still be completed by either player, not only when the grid is
// full.
func evaluate(sq [9]mark) Outcome {
	winnable := false
	for _, l := range lines {
		a, b, c := sq[l[0]], sq[l[1]], sq[l[2]]
		if a != empty && a != dead && a == b && b == c {
			if a == markX {
				return XWins
			}
			return OWins
		}
		if !winnable && lineWinnable(a, b, c) {
			winnable = true
		}
	}
	if winnable {
		return Open
	}
	return Draw
}

func lineWinnable(a, b, c mark) bool {
	var hasX, hasO bool
	for _, m := range [3]mark{a, b, c} {
		switch m {
		case dead:
			return false
		case markX:
			hasX = true
		case markO:
			hasO = true
		}
	}
	return !(hasX && hasO)
}

func cellMarks(cells *[9]Player) [9]mark {
	var sq [9]mark
	for i, p := range cells {
		switch p {
		case X:
			sq[i] = markX
		case O:
			sq[i] = markO
		}
	}
	return sq
}

func boardMarks(boards *[9]Outcome) [9]mark {
	var sq [9]mark
	for i, o := range boards {
		switch o {
		case XWins:
			sq[i] = markX
		case OWins:
			sq[i] = markO
		case Draw:
			sq[i] = dead
		}
	}
	return sq
}
