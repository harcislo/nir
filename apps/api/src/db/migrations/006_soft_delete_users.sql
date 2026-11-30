ALTER TABLE users
  ADD COLUMN deleted_at timestamptz,
  ADD CONSTRAINT users_deleted_account_check
    CHECK (deleted_at IS NULL OR (role <> 'ADMIN' AND status = 'BLOCKED'));
