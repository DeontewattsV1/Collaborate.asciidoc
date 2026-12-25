-- Active one-time sign-in challenges. The nonce, attempt count, and consumed
-- flag are shared across serverless isolates. Cookie copies of an older nonce
-- are rejected once a newer challenge replaces this row.
create table if not exists guild_otp_challenges (
  dest_key text primary key,
  nonce text not null,
  attempts integer not null default 0,
  expires_at bigint not null,
  consumed boolean not null default false
);
