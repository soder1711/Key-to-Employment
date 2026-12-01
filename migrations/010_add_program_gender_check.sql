ALTER TABLE programs
ADD COLUMN gender_check INTEGER NOT NULL DEFAULT 0 CHECK (gender_check IN (0, 1));
