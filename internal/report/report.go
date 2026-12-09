// Package report is the Go twin of lib/report.ts: pull N rows, aggregate in
// the handler. This is the "CPU work on top of the DB" benchmark.
package report

import (
	"context"
	"math"
	"sort"

	"nextgobench/internal/db"
)

type Row struct {
	ID         int
	Category   string
	PriceCents int
	Quantity   int
}

type CategoryStats struct {
	Category      string  `json:"category"`
	Count         int     `json:"count"`
	TotalQuantity int     `json:"totalQuantity"`
	RevenueCents  int64   `json:"revenueCents"`
	AvgPriceCents float64 `json:"avgPriceCents"`
	StdDevCents   float64 `json:"stdDevCents"`
	P50PriceCents int     `json:"p50PriceCents"`
	P95PriceCents int     `json:"p95PriceCents"`
}

type TopItem struct {
	ID         int   `json:"id"`
	ValueCents int64 `json:"valueCents"`
}

type Report struct {
	Rows       int             `json:"rows"`
	Categories []CategoryStats `json:"categories"`
	Top        []TopItem       `json:"top"`
}

func Fetch(ctx context.Context, limit int) ([]Row, error) {
	pool, err := db.Pool()
	if err != nil {
		return nil, err
	}
	rows, err := pool.Query(ctx, `SELECT id, category, price_cents, quantity FROM items ORDER BY id LIMIT $1`, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := make([]Row, 0, limit)
	for rows.Next() {
		var r Row
		if err := rows.Scan(&r.ID, &r.Category, &r.PriceCents, &r.Quantity); err != nil {
			return nil, err
		}
		out = append(out, r)
	}
	return out, rows.Err()
}

func Build(rows []Row) Report {
	prices := map[string][]int{}
	stats := map[string]*CategoryStats{}
	for _, r := range rows {
		s := stats[r.Category]
		if s == nil {
			s = &CategoryStats{Category: r.Category}
			stats[r.Category] = s
		}
		s.Count++
		s.TotalQuantity += r.Quantity
		s.RevenueCents += int64(r.PriceCents) * int64(r.Quantity)
		prices[r.Category] = append(prices[r.Category], r.PriceCents)
	}

	cats := make([]CategoryStats, 0, len(stats))
	for name, s := range stats {
		p := prices[name]
		sort.Ints(p)
		var sum, sq float64
		for _, v := range p {
			sum += float64(v)
		}
		mean := sum / float64(len(p))
		for _, v := range p {
			d := float64(v) - mean
			sq += d * d
		}
		s.AvgPriceCents = math.Round(mean*100) / 100
		s.StdDevCents = math.Round(math.Sqrt(sq/float64(len(p)))*100) / 100
		s.P50PriceCents = percentile(p, 0.50)
		s.P95PriceCents = percentile(p, 0.95)
		cats = append(cats, *s)
	}
	sort.Slice(cats, func(i, j int) bool { return cats[i].Category < cats[j].Category })

	top := make([]TopItem, len(rows))
	for i, r := range rows {
		top[i] = TopItem{ID: r.ID, ValueCents: int64(r.PriceCents) * int64(r.Quantity)}
	}
	sort.Slice(top, func(i, j int) bool {
		if top[i].ValueCents != top[j].ValueCents {
			return top[i].ValueCents > top[j].ValueCents
		}
		return top[i].ID < top[j].ID
	})
	if len(top) > 10 {
		top = top[:10]
	}

	return Report{Rows: len(rows), Categories: cats, Top: top}
}

// percentile uses the nearest-rank method on a sorted slice.
func percentile(sorted []int, p float64) int {
	idx := int(math.Ceil(p*float64(len(sorted)))) - 1
	if idx < 0 {
		idx = 0
	}
	return sorted[idx]
}
