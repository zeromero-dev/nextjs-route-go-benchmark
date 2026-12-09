// Package webhook is the Go twin of lib/webhook.ts: verify an HMAC-SHA256
// signature over the raw body, then parse and aggregate the events.
package webhook

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"os"
	"strings"
)

type Event struct {
	ID     string  `json:"id"`
	Type   string  `json:"type"`
	Amount float64 `json:"amount"`
}

type Payload struct {
	Events []Event `json:"events"`
}

type Result struct {
	OK     bool               `json:"ok"`
	Events int                `json:"events"`
	Totals map[string]float64 `json:"totals"`
}

func Secret() string {
	if s := os.Getenv("WEBHOOK_SECRET"); s != "" {
		return s
	}
	return "bench-secret"
}

// Verify checks a "sha256=<hex>" header in constant time.
func Verify(body []byte, header string) bool {
	sig, ok := strings.CutPrefix(header, "sha256=")
	if !ok {
		return false
	}
	got, err := hex.DecodeString(sig)
	if err != nil {
		return false
	}
	mac := hmac.New(sha256.New, []byte(Secret()))
	mac.Write(body)
	return hmac.Equal(got, mac.Sum(nil))
}

func Process(body []byte) (Result, error) {
	var p Payload
	if err := json.Unmarshal(body, &p); err != nil {
		return Result{}, err
	}
	totals := map[string]float64{}
	for _, e := range p.Events {
		totals[e.Type] += e.Amount
	}
	return Result{OK: true, Events: len(p.Events), Totals: totals}, nil
}
