-- Equivalent schema for a hosted Cloudflare D1 deployment.
CREATE TABLE trips (
    token TEXT PRIMARY KEY NOT NULL,
    version INTEGER NOT NULL,
    payload TEXT NOT NULL
);
