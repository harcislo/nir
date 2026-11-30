CREATE UNIQUE INDEX users_current_login_idx ON users (login) WHERE deleted_at IS NULL;

ALTER TABLE users DROP CONSTRAINT users_login_key;
