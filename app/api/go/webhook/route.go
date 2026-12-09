package route

import (
	"io"
	"net/http"

	"nextgobench/internal/httpx"
	"nextgobench/internal/webhook"
)

func POST(w http.ResponseWriter, r *http.Request) {
	body, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 5<<20))
	if err != nil {
		httpx.Error(w, http.StatusRequestEntityTooLarge, "body too large")
		return
	}
	if !webhook.Verify(body, r.Header.Get("X-Signature")) {
		httpx.Error(w, http.StatusUnauthorized, "invalid signature")
		return
	}
	result, err := webhook.Process(body)
	if err != nil {
		httpx.Error(w, http.StatusBadRequest, "invalid JSON")
		return
	}
	httpx.JSON(w, http.StatusOK, result)
}
