CREATE TABLE departments (
 id VARCHAR(36) PRIMARY KEY, name VARCHAR(120) NOT NULL UNIQUE, description TEXT,
 active BOOLEAN NOT NULL DEFAULT TRUE, created_at TIMESTAMP(6) NOT NULL, updated_at TIMESTAMP(6) NOT NULL
) ENGINE=InnoDB;
CREATE TABLE users (
 id VARCHAR(36) PRIMARY KEY, name VARCHAR(100) NOT NULL, email VARCHAR(190) NOT NULL UNIQUE,
 password_hash VARCHAR(100) NOT NULL, role VARCHAR(20) NOT NULL, department_id VARCHAR(36),
 course VARCHAR(120), designation VARCHAR(120), phone VARCHAR(30), profile_photo TEXT,
 active BOOLEAN NOT NULL DEFAULT TRUE, pref_complaint_updates BOOLEAN NOT NULL DEFAULT TRUE,
 pref_assignments BOOLEAN NOT NULL DEFAULT TRUE, pref_comments BOOLEAN NOT NULL DEFAULT TRUE,
 pref_sla_alerts BOOLEAN NOT NULL DEFAULT TRUE, created_at TIMESTAMP(6) NOT NULL, updated_at TIMESTAMP(6) NOT NULL,
 INDEX idx_users_role_active(role,active), INDEX idx_users_department(department_id),
 CONSTRAINT fk_users_department FOREIGN KEY(department_id) REFERENCES departments(id)
) ENGINE=InnoDB;
CREATE TABLE complaint_categories (
 id VARCHAR(36) PRIMARY KEY, name VARCHAR(100) NOT NULL UNIQUE, description TEXT,
 department_id VARCHAR(36) NOT NULL, active BOOLEAN NOT NULL DEFAULT TRUE,
 created_at TIMESTAMP(6) NOT NULL, updated_at TIMESTAMP(6) NOT NULL,
 CONSTRAINT fk_category_department FOREIGN KEY(department_id) REFERENCES departments(id)
) ENGINE=InnoDB;
CREATE TABLE buildings (
 id VARCHAR(36) PRIMARY KEY, name VARCHAR(150) NOT NULL UNIQUE, blocks_csv VARCHAR(500), floors INT,
 usage_description VARCHAR(180), active BOOLEAN NOT NULL DEFAULT TRUE, created_at TIMESTAMP(6) NOT NULL, updated_at TIMESTAMP(6) NOT NULL
) ENGINE=InnoDB;
CREATE TABLE locations (
 id VARCHAR(36) PRIMARY KEY, building_id VARCHAR(36) NOT NULL, block_name VARCHAR(40), floor VARCHAR(40), room VARCHAR(120),
 label VARCHAR(220) NOT NULL, description TEXT, active BOOLEAN NOT NULL DEFAULT TRUE,
 created_at TIMESTAMP(6) NOT NULL, updated_at TIMESTAMP(6) NOT NULL,
 INDEX idx_locations_building_active(building_id,active), CONSTRAINT fk_locations_building FOREIGN KEY(building_id) REFERENCES buildings(id)
) ENGINE=InnoDB;
CREATE TABLE complaints (
 id VARCHAR(36) PRIMARY KEY, complaint_number VARCHAR(30) NOT NULL UNIQUE, title VARCHAR(180) NOT NULL,
 description VARCHAR(1200) NOT NULL, category_id VARCHAR(36) NOT NULL, priority VARCHAR(20) NOT NULL,
 status VARCHAR(20) NOT NULL, building_id VARCHAR(36) NOT NULL, location_id VARCHAR(36) NOT NULL,
 reported_by VARCHAR(36) NOT NULL, assigned_to VARCHAR(36), department_id VARCHAR(36) NOT NULL,
 image_url VARCHAR(1000), ai_suggested_category VARCHAR(100), ai_suggested_priority VARCHAR(20),
 ai_suggested_department VARCHAR(120), ai_summary VARCHAR(600), ai_confidence DOUBLE,
 created_at TIMESTAMP(6) NOT NULL, updated_at TIMESTAMP(6) NOT NULL, resolved_at TIMESTAMP(6),
 INDEX idx_complaint_reporter_created(reported_by,created_at), INDEX idx_complaint_assignee_status(assigned_to,status),
 INDEX idx_complaint_department_status(department_id,status), INDEX idx_complaint_status_priority_created(status,priority,created_at),
 CONSTRAINT fk_complaint_category FOREIGN KEY(category_id) REFERENCES complaint_categories(id),
 CONSTRAINT fk_complaint_building FOREIGN KEY(building_id) REFERENCES buildings(id),
 CONSTRAINT fk_complaint_location FOREIGN KEY(location_id) REFERENCES locations(id),
 CONSTRAINT fk_complaint_reporter FOREIGN KEY(reported_by) REFERENCES users(id),
 CONSTRAINT fk_complaint_assignee FOREIGN KEY(assigned_to) REFERENCES users(id),
 CONSTRAINT fk_complaint_department FOREIGN KEY(department_id) REFERENCES departments(id)
) ENGINE=InnoDB;
CREATE TABLE complaint_status_history (
 id VARCHAR(36) PRIMARY KEY, complaint_id VARCHAR(30) NOT NULL, status VARCHAR(20) NOT NULL,
 changed_by VARCHAR(36) NOT NULL, note VARCHAR(500), changed_at TIMESTAMP(6) NOT NULL,
 INDEX idx_status_history_complaint_time(complaint_id,changed_at),
 CONSTRAINT fk_history_complaint FOREIGN KEY(complaint_id) REFERENCES complaints(complaint_number),
 CONSTRAINT fk_history_user FOREIGN KEY(changed_by) REFERENCES users(id)
) ENGINE=InnoDB;
CREATE TABLE complaint_comments (
 id VARCHAR(36) PRIMARY KEY, complaint_id VARCHAR(30) NOT NULL, user_id VARCHAR(36) NOT NULL,
 text VARCHAR(1200) NOT NULL, created_at TIMESTAMP(6) NOT NULL, INDEX idx_comments_complaint_time(complaint_id,created_at),
 CONSTRAINT fk_comment_complaint FOREIGN KEY(complaint_id) REFERENCES complaints(complaint_number),
 CONSTRAINT fk_comment_user FOREIGN KEY(user_id) REFERENCES users(id)
) ENGINE=InnoDB;
CREATE TABLE complaint_assignments (
 id VARCHAR(36) PRIMARY KEY, complaint_id VARCHAR(30) NOT NULL, assigned_by VARCHAR(36) NOT NULL,
 staff_id VARCHAR(36) NOT NULL, department_id VARCHAR(36) NOT NULL, assigned_at TIMESTAMP(6) NOT NULL, note VARCHAR(300),
 INDEX idx_assignments_complaint_time(complaint_id,assigned_at),
 CONSTRAINT fk_assignment_complaint FOREIGN KEY(complaint_id) REFERENCES complaints(complaint_number),
 CONSTRAINT fk_assignment_assigner FOREIGN KEY(assigned_by) REFERENCES users(id),
 CONSTRAINT fk_assignment_staff FOREIGN KEY(staff_id) REFERENCES users(id),
 CONSTRAINT fk_assignment_department FOREIGN KEY(department_id) REFERENCES departments(id)
) ENGINE=InnoDB;
CREATE TABLE complaint_resolutions (
 id VARCHAR(36) PRIMARY KEY, complaint_id VARCHAR(30) NOT NULL, resolved_by VARCHAR(36) NOT NULL,
 note VARCHAR(1200) NOT NULL, evidence_image_url VARCHAR(1000), verification_status VARCHAR(20) NOT NULL,
 resolved_at TIMESTAMP(6) NOT NULL, verified_at TIMESTAMP(6), verified_by VARCHAR(36),
 INDEX idx_resolution_complaint_time(complaint_id,resolved_at),
 CONSTRAINT fk_resolution_complaint FOREIGN KEY(complaint_id) REFERENCES complaints(complaint_number),
 CONSTRAINT fk_resolution_staff FOREIGN KEY(resolved_by) REFERENCES users(id),
 CONSTRAINT fk_resolution_verifier FOREIGN KEY(verified_by) REFERENCES users(id)
) ENGINE=InnoDB;
CREATE TABLE complaint_feedback (
 id VARCHAR(36) PRIMARY KEY, complaint_id VARCHAR(30) NOT NULL, resolution_id VARCHAR(36) NOT NULL, student_id VARCHAR(36) NOT NULL,
 rating INT NOT NULL, comment VARCHAR(1000), created_at TIMESTAMP(6) NOT NULL,
 UNIQUE KEY uq_feedback_resolution_student(resolution_id,student_id),
 CONSTRAINT fk_feedback_complaint FOREIGN KEY(complaint_id) REFERENCES complaints(complaint_number),
 CONSTRAINT fk_feedback_resolution FOREIGN KEY(resolution_id) REFERENCES complaint_resolutions(id),
 CONSTRAINT fk_feedback_student FOREIGN KEY(student_id) REFERENCES users(id)
) ENGINE=InnoDB;
CREATE TABLE notifications (
 id VARCHAR(36) PRIMARY KEY, recipient_user_id VARCHAR(36) NOT NULL, title VARCHAR(180) NOT NULL,
 message VARCHAR(1000) NOT NULL, type VARCHAR(30) NOT NULL, related_complaint_id VARCHAR(30),
 is_read BOOLEAN NOT NULL DEFAULT FALSE, event_key VARCHAR(120) NOT NULL UNIQUE, created_at TIMESTAMP(6) NOT NULL,
 INDEX idx_notifications_user_read_created(recipient_user_id,is_read,created_at),
 CONSTRAINT fk_notification_user FOREIGN KEY(recipient_user_id) REFERENCES users(id)
) ENGINE=InnoDB;
CREATE TABLE sla_rules (
 id VARCHAR(36) PRIMARY KEY, priority VARCHAR(20) NOT NULL UNIQUE, acknowledge_hours INT NOT NULL,
 resolve_hours INT NOT NULL, updated_at TIMESTAMP(6) NOT NULL
) ENGINE=InnoDB;
CREATE TABLE ai_analyses (
 id VARCHAR(36) PRIMARY KEY, complaint_id VARCHAR(30) NOT NULL, requested_by VARCHAR(36) NOT NULL,
 provider VARCHAR(50) NOT NULL, model VARCHAR(100) NOT NULL, input_summary TEXT, result_json TEXT,
 confidence DOUBLE NOT NULL, created_at TIMESTAMP(6) NOT NULL,
 CONSTRAINT fk_ai_complaint FOREIGN KEY(complaint_id) REFERENCES complaints(complaint_number),
 CONSTRAINT fk_ai_user FOREIGN KEY(requested_by) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE complaint_number_sequences (
 year INT PRIMARY KEY, next_value BIGINT NOT NULL
) ENGINE=InnoDB;
