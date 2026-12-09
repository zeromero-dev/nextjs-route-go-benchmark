package route

import (
	"net/http"
	"strconv"

	"nextgobench/internal/httpx"
	"nextgobench/internal/report"
)

func GET(w http.ResponseWriter, r *http.Request) {
	limit, err := strconv.Atoi(r.URL.Query().Get("limit"))
	if err != nil || limit < 1 || limit > 100_000 {
		limit = 20_000
	}
	rows, err := report.Fetch(r.Context(), limit)
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, err.Error())
		return
	}
	httpx.JSON(w, http.StatusOK, report.Build(rows))
}
