-- Umpire's own accounts, and the matches they keep (Francisco, 27 December 2026: "Matches should be kept in server like the
-- tennis broker data is"; "Accounts should be separate"). An account is a first name and its passkeys: no email address.
CREATE TABLE accounts (
  id text PRIMARY KEY,
  name text NOT NULL,
  -- counts every change to its matches, so that an iPhone asks only for what has changed since it last did
  rev integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE passkeys (
  id text PRIMARY KEY,
  account_id text NOT NULL REFERENCES accounts ON DELETE CASCADE,
  public_key text NOT NULL,
  counter bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX passkeys_of ON passkeys (account_id);

-- Only a mark of the sign-in is kept (its SHA-256), never what opens it.
CREATE TABLE sessions (
  mark text PRIMARY KEY,
  account_id text NOT NULL REFERENCES accounts ON DELETE CASCADE,
  seen_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sessions_of ON sessions (account_id);

-- What a passkey is asked to sign: good once, for a few minutes. account_id is the one a new account will have.
CREATE TABLE challenges (
  challenge text PRIMARY KEY,
  account_id text,
  until timestamptz NOT NULL
);

-- A match as src/core/match.js keeps it, without anything Apple Watch measured. kept: somebody else scored it, and it was taken
-- from their link. gone: deleted; the match itself is erased, and what is left says so to an iPhone that still has it. live: being
-- played, and there only for whoever follows it from its link: one at a time, and nobody's to keep until it is over.
CREATE TABLE matches (
  account_id text NOT NULL REFERENCES accounts ON DELETE CASCADE,
  id text NOT NULL,
  data jsonb,
  kept boolean NOT NULL DEFAULT false,
  gone boolean NOT NULL DEFAULT false,
  live boolean NOT NULL DEFAULT false,
  rev integer NOT NULL,
  PRIMARY KEY (account_id, id),
  CHECK (gone = (data IS NULL))
);
CREATE INDEX matches_since ON matches (account_id, rev);

CREATE TABLE links (
  token text PRIMARY KEY,
  account_id text NOT NULL,
  match_id text NOT NULL,
  -- whether whoever opens it sees the players' initials alone
  initials boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (account_id, match_id),
  FOREIGN KEY (account_id, match_id) REFERENCES matches (account_id, id) ON DELETE CASCADE
);
