# CampusCare AI

## Current release status

The local demo has been tested with an isolated MySQL database. Public release remains blocked. The old frontend/dist contains a loopback target. Use the [deployment runbook](docs/PRODUCTION_DEPLOYMENT_GUIDE.md) for current ports, startup, public profile requirements and rollback. It takes precedence over earlier deployment notes.

* [Readiness findings and test results](docs/PRODUCTION_READINESS.md)
* [Frontend environment and build gates](docs/FRONTEND_ENVIRONMENT.md)
* [Security checklist](docs/SECURITY_CHECKLIST.md)
* [Smoke tests](docs/SMOKE_TEST_CHECKLIST.md)

## Project overview

Campus maintenance reporting with React, Java 21, Spring Boot 4.2.0, Spring AI 2.1.0 and MySQL 8.4.

Start with the [Windows demo guide](docs/DEMO_DEPLOYMENT_GUIDE.md). Only MySQL runs in Docker. Ollama and the API run on the laptop. The demo profile uses private local image files. The optional full Compose profile retains Cloudinary support.

* [Migration audit](docs/OLLAMA_MIGRATION_AUDIT.md)
* [Ollama setup](docs/OLLAMA_SETUP_WINDOWS.md)
* [AI behavior and evaluation](docs/AI_ARCHITECTURE.md)
* [Image access](docs/LOCAL_FILE_STORAGE.md)
* [Backup and restore](docs/DATABASE_BACKUP_RESTORE.md)
* [Verification and changed files](docs/DEMO_VERIFICATION.md)

Use synthetic data for public demonstrations. Keep real environment files, uploads, logs, backups and Maven caches out of Git.
