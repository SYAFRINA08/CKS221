DROP TABLE IF EXISTS lesson_plans, attempts, children, teachers;
CREATE TABLE teachers (id SERIAL PRIMARY KEY, username TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL);
CREATE TABLE children (id SERIAL PRIMARY KEY, name TEXT NOT NULL);
CREATE TABLE attempts (
  id UUID PRIMARY KEY,               -- made on the tablet, so a re-sync cannot duplicate
  child_id INT NOT NULL REFERENCES children(id),
  activity TEXT NOT NULL,
  correct INT NOT NULL CHECK (correct >= 0),
  mistakes INT NOT NULL CHECK (mistakes >= 0),
  seconds INT NOT NULL CHECK (seconds >= 0),
  points INT NOT NULL CHECK (points >= 0),
  done_at TIMESTAMPTZ NOT NULL);
CREATE INDEX ON attempts (child_id, done_at);
CREATE TABLE lesson_plans (id SERIAL PRIMARY KEY, child_id INT NOT NULL REFERENCES children(id),
  activity TEXT NOT NULL, lesson_date DATE NOT NULL);
