-- Migration 0002: Add LINE AI rate limits table for anonymous rate limiting
CREATE TABLE IF NOT EXISTS line_ai_rate_limits (
  user_hash TEXT NOT NULL,
  date TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (user_hash, date)
);
