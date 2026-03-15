#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DB_PATH="${ROOT_DIR}/prisma/dev.db"
MIGRATIONS_DIR="${ROOT_DIR}/prisma/migrations"
BOOTSTRAP_MIGRATION="20260309170000_init"

mkdir -p "${ROOT_DIR}/prisma"

if [ ! -d "${MIGRATIONS_DIR}" ]; then
  echo "Missing migrations directory: ${MIGRATIONS_DIR}" >&2
  exit 1
fi

sqlite3 "${DB_PATH}" 'CREATE TABLE IF NOT EXISTS "_tagtunes_migrations" ("name" TEXT PRIMARY KEY, "appliedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP);'

existing_user_table="$(sqlite3 "${DB_PATH}" "SELECT name FROM sqlite_master WHERE type='table' AND name='User';")"
applied_bootstrap="$(sqlite3 "${DB_PATH}" "SELECT name FROM _tagtunes_migrations WHERE name='${BOOTSTRAP_MIGRATION}' LIMIT 1;")"

if [ -n "${existing_user_table}" ] && [ -z "${applied_bootstrap}" ]; then
  sqlite3 "${DB_PATH}" "INSERT INTO _tagtunes_migrations (name) VALUES ('${BOOTSTRAP_MIGRATION}');"
fi

applied_any=0

for migration_file in "${MIGRATIONS_DIR}"/*/migration.sql; do
  migration_name="$(basename "$(dirname "${migration_file}")")"
  already_applied="$(sqlite3 "${DB_PATH}" "SELECT name FROM _tagtunes_migrations WHERE name='${migration_name}' LIMIT 1;")"

  if [ -n "${already_applied}" ]; then
    continue
  fi

  sqlite3 "${DB_PATH}" < "${migration_file}"
  sqlite3 "${DB_PATH}" "INSERT INTO _tagtunes_migrations (name) VALUES ('${migration_name}');"
  echo "Applied migration ${migration_name}"
  applied_any=1
done

if [ "${applied_any}" -eq 0 ]; then
  echo "Database is up to date at ${DB_PATH}"
else
  echo "Database ready at ${DB_PATH}"
fi
