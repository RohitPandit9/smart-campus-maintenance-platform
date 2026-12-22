ALTER TABLE users ADD COLUMN student_id VARCHAR(30) NULL AFTER designation;
ALTER TABLE users ADD CONSTRAINT uq_users_student_id UNIQUE (student_id);
