package main

import (
	"context"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"courcelink/api/internal/api"
	"courcelink/api/internal/auth"
	"courcelink/api/internal/config"
	"courcelink/api/internal/execution"
	"courcelink/api/internal/sqlengine"
	"courcelink/api/internal/store"
)

func main() {
	cfg := config.Load()

	st, err := store.New(cfg)
	if err != nil {
		log.Fatalf("failed to initialize control-plane store: %v", err)
	}
	defer st.Close()

	authSvc := auth.NewService(cfg.JWTSecret, cfg.SessionTTL)
	execMgr := execution.NewManager(cfg, st)
	sqlMgr, err := sqlengine.NewManager(cfg, st)
	if err != nil {
		log.Fatalf("failed to initialize SQL engine manager: %v", err)
	}

	srv := api.NewServer(cfg, st, authSvc, execMgr, sqlMgr)
	httpServer := &http.Server{
		Addr:              ":" + cfg.Port,
		Handler:           srv.Handler(),
		ReadHeaderTimeout: 10 * time.Second,
	}

	go func() {
		log.Printf("Universal IDE + SQL Lab Control Plane listening on http://localhost:%s (control DB: %s)", cfg.Port, cfg.ControlDBDriver)
		if err := httpServer.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatalf("server error: %v", err)
		}
	}()

	stop := make(chan os.Signal, 1)
	signal.Notify(stop, syscall.SIGINT, syscall.SIGTERM)
	<-stop

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	_ = httpServer.Shutdown(ctx)
	log.Println("Control plane shut down cleanly.")
}
