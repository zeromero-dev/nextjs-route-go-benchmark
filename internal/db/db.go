// Package db holds the process-wide pgx pool. In production every Go route
// shares one process, so the pool is created once and shared by all routes.
package db

import (
	"context"
	"os"
	"strconv"
	"sync"

	"github.com/jackc/pgx/v5/pgxpool"
)

const defaultURL = "postgres://bench:bench@localhost:5433/bench"

var (
	once sync.Once
	pool *pgxpool.Pool
	err  error
)

// Pool returns the shared pool, created lazily on first use.
func Pool() (*pgxpool.Pool, error) {
	once.Do(func() {
		url := os.Getenv("DATABASE_URL")
		if url == "" {
			url = defaultURL
		}
		cfg, cfgErr := pgxpool.ParseConfig(url)
		if cfgErr != nil {
			err = cfgErr
			return
		}
		cfg.MaxConns = int32(poolSize())
		pool, err = pgxpool.NewWithConfig(context.Background(), cfg)
	})
	return pool, err
}

// poolSize matches the TS side (DB_POOL_SIZE, default 10) so both runtimes
// get the same number of database connections.
func poolSize() int {
	if n, convErr := strconv.Atoi(os.Getenv("DB_POOL_SIZE")); convErr == nil && n > 0 {
		return n
	}
	return 10
}
