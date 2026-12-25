// Command server runs the Super Tic-Tac-Toe game server.
//
// Configuration comes from the environment:
//
//	PORT             listen port (default 8080)
//	ALLOWED_ORIGINS  comma-separated browser origins, e.g. "localhost:5173,*.vercel.app" (default "localhost:5173")
//	TURN_TIMEOUT     time per move in PvP games, e.g. "60s"; "0" disables (default 60s)
//	IDLE_TIMEOUT     remove rooms nobody has connected to for this long (default 30m)
//	LOG_LEVEL        debug, info, warn or error (default info)
package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"

	"github.com/Orion777-cmd/Super-tictactoe/server/internal/room"
	"github.com/Orion777-cmd/Super-tictactoe/server/internal/server"
)

func main() {
	var level slog.Level
	_ = level.UnmarshalText([]byte(env("LOG_LEVEL", "info")))
	log := slog.New(slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{Level: level}))

	if err := run(log); err != nil {
		log.Error("server stopped", "err", err)
		os.Exit(1)
	}
}

func run(log *slog.Logger) error {
	turnTimeout, err := time.ParseDuration(env("TURN_TIMEOUT", "60s"))
	if err != nil {
		return errors.New("TURN_TIMEOUT: " + err.Error())
	}
	idleTimeout, err := time.ParseDuration(env("IDLE_TIMEOUT", "30m"))
	if err != nil {
		return errors.New("IDLE_TIMEOUT: " + err.Error())
	}
	var origins []string
	for _, o := range strings.Split(env("ALLOWED_ORIGINS", "localhost:5173"), ",") {
		if o = strings.TrimSpace(o); o != "" {
			origins = append(origins, o)
		}
	}

	rooms := room.NewManager(room.Config{TurnTimeout: turnTimeout, IdleTimeout: idleTimeout})
	stop := make(chan struct{})
	defer close(stop)
	go rooms.RunJanitor(time.Minute, stop)

	srv := &http.Server{
		Addr:              ":" + env("PORT", "8080"),
		Handler:           server.New(rooms, origins, log).Handler(),
		ReadHeaderTimeout: 10 * time.Second,
	}

	ctx, cancel := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer cancel()
	errc := make(chan error, 1)
	go func() {
		log.Info("listening", "addr", srv.Addr, "origins", origins)
		errc <- srv.ListenAndServe()
	}()

	select {
	case err := <-errc:
		return err
	case <-ctx.Done():
	}
	log.Info("shutting down")
	shutdownCtx, done := context.WithTimeout(context.Background(), 10*time.Second)
	defer done()
	return srv.Shutdown(shutdownCtx)
}

func env(key, def string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return def
}
