package route

import (
	"net/http"

	"nextgobench/internal/httpx"
)

func GET(w http.ResponseWriter, r *http.Request) {
	httpx.JSON(w, http.StatusOK, map[string]string{"message": "Hello from Go!"})
}
