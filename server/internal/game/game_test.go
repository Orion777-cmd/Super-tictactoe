package game

import (
	"errors"
	"testing"
)

func play(t *testing.T, s *State, moves ...Move) {
	t.Helper()
	for _, m := range moves {
		if err := s.Play(m); err != nil {
			t.Fatalf("Play(%v): %v", m, err)
		}
	}
}

func TestFirstMoveAnywhere(t *testing.T) {
	s := New()
	if got := len(s.LegalMoves(nil)); got != 81 {
		t.Fatalf("legal moves at start = %d, want 81", got)
	}
	play(t, &s, Move{Board: 4, Cell: 2})
	if s.Next != O {
		t.Errorf("Next = %v, want O", s.Next)
	}
	if s.Active != 2 {
		t.Errorf("Active = %d, want 2", s.Active)
	}
}

func TestMustPlayInActiveBoard(t *testing.T) {
	s := New()
	play(t, &s, Move{Board: 4, Cell: 2})
	err := s.Play(Move{Board: 5, Cell: 0})
	if !errors.Is(err, ErrWrongBoard) {
		t.Fatalf("err = %v, want ErrWrongBoard", err)
	}
	for _, m := range s.LegalMoves(nil) {
		if m.Board != 2 {
			t.Fatalf("legal move %v outside the active board", m)
		}
	}
}

func TestRejectsBadMoves(t *testing.T) {
	s := New()
	if err := s.Play(Move{Board: 9, Cell: 0}); !errors.Is(err, ErrOutOfRange) {
		t.Errorf("out of range: err = %v", err)
	}
	play(t, &s, Move{Board: 0, Cell: 0}, Move{Board: 0, Cell: 1}, Move{Board: 1, Cell: 0})
	if err := s.Play(Move{Board: 0, Cell: 0}); !errors.Is(err, ErrOccupied) {
		t.Errorf("occupied: err = %v", err)
	}
}

func TestSmallBoardWinAndFreeMove(t *testing.T) {
	s := New()
	// O takes board 0 with the middle row (cells 3, 4, 5).
	play(t, &s,
		Move{0, 0}, Move{0, 1}, // O must reply in board 0
		Move{1, 0}, Move{0, 2},
		Move{2, 0}, Move{0, 4}, // O takes the centre of board 0
		Move{4, 0}, Move{0, 3},
		Move{3, 0}, Move{0, 5},
	)
	if s.Boards[0] != OWins {
		t.Fatalf("board 0 = %v, want O", s.Boards[0])
	}
	// X is sent to board 5. Play there, sending O to board 0, which is won:
	// O may now play anywhere open.
	play(t, &s, Move{5, 0})
	if s.Active != AnyBoard {
		t.Fatalf("Active = %d, want AnyBoard after being sent to a decided board", s.Active)
	}
	if err := s.Play(Move{Board: 0, Cell: 6}); !errors.Is(err, ErrBoardClosed) {
		t.Fatalf("playing in a decided board: err = %v, want ErrBoardClosed", err)
	}
}

func TestEvaluate(t *testing.T) {
	tests := []struct {
		name string
		sq   [9]mark
		want Outcome
	}{
		{"empty", [9]mark{}, Open},
		{"row", [9]mark{markX, markX, markX}, XWins},
		{"diagonal", [9]mark{markO, 0, 0, 0, markO, 0, 0, 0, markO}, OWins},
		{"dead squares never win", [9]mark{dead, dead, dead}, Open},
		{
			"full without a line is a draw",
			[9]mark{markX, markO, markX, markX, markO, markO, markO, markX, markX},
			Draw,
		},
		{
			// X O X / X O O / O X _ : every line already holds both
			// players, so the empty cell can't decide anything.
			"draw detected before the grid is full",
			[9]mark{markX, markO, markX, markX, markO, markO, markO, markX, empty},
			Draw,
		},
		{
			"one line still open",
			[9]mark{markX, markO, markX, markO, empty, empty, empty, empty, empty},
			Open,
		},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := evaluate(tt.sq); got != tt.want {
				t.Errorf("evaluate = %v, want %v", got, tt.want)
			}
		})
	}
}

func TestWholeGameWin(t *testing.T) {
	s := New()
	s.Boards[0], s.Boards[1] = XWins, XWins
	s.Cells[2] = [9]Player{X, X, None, O, O, None, None, None, None}
	s.Active = 2
	play(t, &s, Move{Board: 2, Cell: 2})
	if s.Result != XWins {
		t.Fatalf("Result = %v, want X", s.Result)
	}
	if err := s.Play(Move{Board: 3, Cell: 0}); !errors.Is(err, ErrGameOver) {
		t.Fatalf("move after the game: err = %v, want ErrGameOver", err)
	}
	if got := len(s.LegalMoves(nil)); got != 0 {
		t.Fatalf("legal moves after the game = %d, want 0", got)
	}
}

func TestForfeit(t *testing.T) {
	s := New()
	s.Forfeit(X)
	if s.Result != OWins {
		t.Fatalf("Result = %v, want O after X forfeits", s.Result)
	}
	s.Forfeit(O)
	if s.Result != OWins {
		t.Fatal("forfeiting a finished game changed the result")
	}
}

func TestStateIsAValue(t *testing.T) {
	a := New()
	b := a
	play(t, &b, Move{Board: 0, Cell: 0})
	if a.Cells[0][0] != None {
		t.Fatal("playing on a copy changed the original")
	}
}
