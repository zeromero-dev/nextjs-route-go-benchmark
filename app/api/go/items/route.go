package route

import (
	"net/http"
	"strconv"

	"nextgobench/internal/httpx"
	"nextgobench/internal/items"
)

func GET(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	limit := clamp(q.Get("limit"), 50, 1, 100)
	offset := clamp(q.Get("offset"), 0, 0, 1_000_000)
	list, err := items.List(r.Context(), q.Get("q"), q.Get("category"), limit, offset)
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, err.Error())
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"items": list, "limit": limit, "offset": offset})
}

func POST(w http.ResponseWriter, r *http.Request) {
	in, err := items.DecodeInput(w, r)
	if err != nil {
		httpx.Error(w, http.StatusBadRequest, err.Error())
		return
	}
	item, err := items.Create(r.Context(), in)
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, err.Error())
		return
	}
	httpx.JSON(w, http.StatusCreated, item)
}

func clamp(raw string, def, lo, hi int) int {
	n, err := strconv.Atoi(raw)
	if err != nil {
		return def
	}
	return max(lo, min(hi, n))
}
