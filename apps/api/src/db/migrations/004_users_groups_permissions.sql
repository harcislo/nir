ALTER TABLE users
  ADD COLUMN full_name varchar(255),
  ADD COLUMN organization varchar(255),
  ADD COLUMN position varchar(255),
  ADD COLUMN phone varchar(50),
  ADD COLUMN email varchar(255),
  ADD COLUMN role varchar(20) NOT NULL DEFAULT 'USER',
  ADD COLUMN status varchar(20) NOT NULL DEFAULT 'ACTIVE',
  ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE users
  ADD CONSTRAINT users_role_check CHECK (role IN ('ADMIN', 'OPERATOR', 'USER')),
  ADD CONSTRAINT users_status_check CHECK (status IN ('ACTIVE', 'BLOCKED'));

UPDATE users SET full_name = login WHERE full_name IS NULL;

UPDATE users
SET role = 'ADMIN'
WHERE id = (SELECT id FROM users ORDER BY created_at, id LIMIT 1);

ALTER TABLE users ALTER COLUMN full_name SET NOT NULL;

CREATE UNIQUE INDEX users_single_admin_idx ON users (role) WHERE role = 'ADMIN';
CREATE INDEX users_status_idx ON users (status);
CREATE INDEX users_full_name_trgm_idx ON users USING gin (full_name gin_trgm_ops);

CREATE TRIGGER users_set_updated_at
BEFORE UPDATE ON users
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

CREATE TABLE groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name varchar(255) NOT NULL UNIQUE,
  description text,
  status varchar(20) NOT NULL DEFAULT 'ACTIVE',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT groups_status_check CHECK (status IN ('ACTIVE', 'ARCHIVED'))
);

CREATE INDEX groups_status_idx ON groups (status);
CREATE INDEX groups_name_trgm_idx ON groups USING gin (name gin_trgm_ops);

CREATE TRIGGER groups_set_updated_at
BEFORE UPDATE ON groups
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

CREATE TABLE user_groups (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  group_id uuid NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  is_owner boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, group_id)
);

CREATE INDEX user_groups_group_idx ON user_groups (group_id);
CREATE INDEX user_groups_owner_idx ON user_groups (group_id, is_owner) WHERE is_owner;

INSERT INTO groups (name, description)
VALUES ('Общая', 'Группа для записей, созданных до появления разграничения доступа');

INSERT INTO user_groups (user_id, group_id, is_owner)
SELECT u.id, g.id, u.role = 'ADMIN'
FROM users u
CROSS JOIN groups g
WHERE g.name = 'Общая'
ON CONFLICT (user_id, group_id) DO NOTHING;

ALTER TABLE measurements
  ADD COLUMN group_id uuid REFERENCES groups(id) ON DELETE RESTRICT,
  ADD COLUMN created_by uuid REFERENCES users(id) ON DELETE RESTRICT,
  ADD COLUMN operator_id uuid REFERENCES users(id) ON DELETE SET NULL;

UPDATE measurements
SET group_id = (SELECT id FROM groups WHERE name = 'Общая')
WHERE group_id IS NULL;

UPDATE measurements
SET created_by = (SELECT id FROM users WHERE role = 'ADMIN' LIMIT 1),
    operator_id = (SELECT id FROM users WHERE role = 'ADMIN' LIMIT 1)
WHERE created_by IS NULL;

ALTER TABLE measurements
  ALTER COLUMN group_id SET NOT NULL,
  ALTER COLUMN created_by SET NOT NULL;

CREATE INDEX measurements_group_idx ON measurements (group_id);
CREATE INDEX measurements_created_by_idx ON measurements (created_by);
CREATE INDEX measurements_operator_idx ON measurements (operator_id);
