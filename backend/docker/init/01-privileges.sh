#!/bin/sh
# P7-002 / P7-004: executed once by the MySQL entrypoint on a FRESH data volume.
# - Creates the dedicated migration account (DDL-capable, scoped to the app schema).
# - Reduces the runtime application account to DML only (SELECT/INSERT/UPDATE/DELETE).
# - Removes any remote-root privileges (root remains socket/localhost-only inside the container).
# Credentials come from the environment; nothing secret is embedded in this script.
set -e

mysql -uroot -p"${MYSQL_ROOT_PASSWORD}" <<EOSQL
CREATE USER IF NOT EXISTS '${DB_MIGRATION_USERNAME}'@'%' IDENTIFIED BY '${DB_MIGRATION_PASSWORD}';
GRANT ALL PRIVILEGES ON \`${MYSQL_DATABASE}\`.* TO '${DB_MIGRATION_USERNAME}'@'%';
REVOKE ALL PRIVILEGES ON \`${MYSQL_DATABASE}\`.* FROM '${MYSQL_USER}'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON \`${MYSQL_DATABASE}\`.* TO '${MYSQL_USER}'@'%';
EOSQL

# Restrict root@'%' if the image created one (MYSQL_ROOT_HOST=localhost normally prevents it).
mysql -uroot -p"${MYSQL_ROOT_PASSWORD}" -N -e "SELECT COUNT(*) FROM mysql.user WHERE user='root' AND host='%';" | grep -q '^1$' && \
  mysql -uroot -p"${MYSQL_ROOT_PASSWORD}" -e "DROP USER 'root'@'%';" || true

mysql -uroot -p"${MYSQL_ROOT_PASSWORD}" -e "FLUSH PRIVILEGES;"
echo "campuscare init: migration + runtime privileges applied"
