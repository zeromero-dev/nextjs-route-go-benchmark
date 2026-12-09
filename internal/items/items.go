// Package items is the Go twin of lib/items.ts: same validation, same SQL.
package items

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"time"

	"github.com/jackc/pgx/v5"
	"nextgobench/internal/db"
)

type Item struct {
	ID          int       `db:"id" json:"id"`
	Name        string    `db:"name" json:"name"`
	Description string    `db:"description" json:"description"`
	Category    string    `db:"category" json:"category"`
	PriceCents  int       `db:"price_cents" json:"priceCents"`
	Quantity    int       `db:"quantity" json:"quantity"`
	CreatedAt   time.Time `db:"created_at" json:"createdAt"`
}

// MarshalJSON formats createdAt like JS Date#toJSON (UTC, millisecond
// precision) so both runtimes return byte-identical items.
func (i Item) MarshalJSON() ([]byte, error) {
	type plain Item
	return json.Marshal(struct {
		plain
		CreatedAt string `json:"createdAt"`
	}{plain(i), i.CreatedAt.UTC().Format("2006-01-02T15:04:05.000Z")})
}

type Input struct {
	Name        string `json:"name"`
	Description string `json:"description"`
	Category    string `json:"category"`
	PriceCents  *int   `json:"priceCents"`
	Quantity    *int   `json:"quantity"`
}

var Categories = map[string]bool{
	"books": true, "games": true, "tools": true, "garden": true, "toys": true, "music": true,
	"sports": true, "beauty": true, "food": true, "office": true, "auto": true, "pets": true,
}

var ErrNotFound = errors.New("not found")

const columns = "id, name, description, category, price_cents, quantity, created_at"

// DecodeInput reads and validates a JSON body (max 1 MB).
func DecodeInput(w http.ResponseWriter, r *http.Request) (Input, error) {
	var in Input
	body, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 1<<20))
	if err != nil {
		return in, errors.New("body too large")
	}
	if err := json.Unmarshal(body, &in); err != nil {
		return in, errors.New("invalid JSON")
	}
	switch {
	case in.Name == "" || len(in.Name) > 200:
		return in, errors.New("name must be 1-200 characters")
	case len(in.Description) > 2000:
		return in, errors.New("description must be at most 2000 characters")
	case !Categories[in.Category]:
		return in, errors.New("unknown category")
	case in.PriceCents == nil || *in.PriceCents < 0:
		return in, errors.New("priceCents must be a non-negative integer")
	case in.Quantity == nil || *in.Quantity < 0:
		return in, errors.New("quantity must be a non-negative integer")
	}
	return in, nil
}

func List(ctx context.Context, q, category string, limit, offset int) ([]Item, error) {
	pool, err := db.Pool()
	if err != nil {
		return nil, err
	}
	rows, _ := pool.Query(ctx, `SELECT `+columns+` FROM items
		WHERE ($1 = '' OR name LIKE $1 || '%') AND ($2 = '' OR category = $2)
		ORDER BY id LIMIT $3 OFFSET $4`, q, category, limit, offset)
	return pgx.CollectRows(rows, pgx.RowToStructByName[Item])
}

func Get(ctx context.Context, id int) (Item, error) {
	return one(ctx, `SELECT `+columns+` FROM items WHERE id = $1`, id)
}

func Create(ctx context.Context, in Input) (Item, error) {
	return one(ctx, `INSERT INTO items (name, description, category, price_cents, quantity)
		VALUES ($1, $2, $3, $4, $5) RETURNING `+columns,
		in.Name, in.Description, in.Category, *in.PriceCents, *in.Quantity)
}

func Update(ctx context.Context, id int, in Input) (Item, error) {
	return one(ctx, `UPDATE items SET name = $2, description = $3, category = $4,
		price_cents = $5, quantity = $6 WHERE id = $1 RETURNING `+columns,
		id, in.Name, in.Description, in.Category, *in.PriceCents, *in.Quantity)
}

func Delete(ctx context.Context, id int) error {
	pool, err := db.Pool()
	if err != nil {
		return err
	}
	tag, err := pool.Exec(ctx, `DELETE FROM items WHERE id = $1`, id)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}

func one(ctx context.Context, sql string, args ...any) (Item, error) {
	pool, err := db.Pool()
	if err != nil {
		return Item{}, err
	}
	rows, _ := pool.Query(ctx, sql, args...)
	item, err := pgx.CollectExactlyOneRow(rows, pgx.RowToStructByName[Item])
	if errors.Is(err, pgx.ErrNoRows) {
		return Item{}, ErrNotFound
	}
	return item, err
}
