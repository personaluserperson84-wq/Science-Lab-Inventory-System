---
name: Session table manual creation
description: The connect-pg-simple session table must be created explicitly; createTableIfMissing is unreliable
---

## The rule
Create the PostgreSQL session table explicitly via SQL before starting the API server for the first time.

## Why
`connect-pg-simple` has a `createTableIfMissing: true` option, but it sometimes fails silently if the DB connection isn't fully ready at middleware setup time. Without the table, sessions are issued as cookies but not persisted — so every authenticated request returns 401 after a fresh login.

## How to apply
Run this SQL once (idempotent):

```sql
CREATE TABLE IF NOT EXISTS "session" (
  "sid" varchar NOT NULL COLLATE "default",
  "sess" json NOT NULL,
  "expire" timestamp(6) NOT NULL,
  CONSTRAINT "session_pkey" PRIMARY KEY ("sid") NOT DEFERRABLE INITIALLY IMMEDIATE
) WITH (OIDS=FALSE);
CREATE INDEX IF NOT EXISTS "IDX_session_expire" ON "session" ("expire");
```
