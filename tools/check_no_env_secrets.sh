#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

SECRET_CONTENT_PATTERN='(SUPABASE_KEY\s*=\s*eyJ[A-Za-z0-9._-]{20,}|SUPABASE_JWT_SECRET\s*=\s*[^\s"'\''<>]{32,}|postgresql://postgres\.[a-zA-Z0-9]+:[^@\s<]+@)'

check_file_content() {
  local target_file="$1"
  if grep -nE "${SECRET_CONTENT_PATTERN}" "${target_file}" >/dev/null 2>&1; then
    echo "[FAIL] Potential committed secret pattern in ${target_file}"
    return 1
  fi
  return 0
}

if [[ "${1:-}" == "--selftest" ]]; then
  TMP_DIR="$(mktemp -d)"
  trap 'rm -rf "${TMP_DIR}"' EXIT
  printf '%s%s\n' 'SUPABASE_KEY=' 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.payload.sig' > "${TMP_DIR}/leak.txt"
  if check_file_content "${TMP_DIR}/leak.txt" >/dev/null 2>&1; then
    echo "[SELFTEST FAIL] Failed to catch leaked SUPABASE_KEY"
    exit 1
  fi
  printf '%s\n' 'SUPABASE_KEY=your-service-role-key' > "${TMP_DIR}/safe.example"
  if ! check_file_content "${TMP_DIR}/safe.example" >/dev/null 2>&1; then
    echo "[SELFTEST FAIL] False positive on placeholder example"
    exit 1
  fi
  echo "[OK] check_no_env_secrets selftest passed (red-check verified)"
  exit 0
fi

cd "${ROOT_DIR}"

TRACKED_ENV_FILES="$(git ls-files | grep -E '(^|/)\.env(\.[^/]+)?$' | grep -vE '\.example$' || true)"
if [[ -n "${TRACKED_ENV_FILES}" ]]; then
  echo "[FAIL] Tracked .env secret file(s) detected in git:"
  echo "${TRACKED_ENV_FILES}"
  exit 1
fi

VIOLATIONS=0
while IFS= read -r tracked_file; do
  [[ -f "${tracked_file}" ]] || continue
  case "${tracked_file}" in
    *.example|*.png|*.jpg|*.ico|*.lock|package-lock.json|*/test_*.py)
      continue
      ;;
  esac
  if ! check_file_content "${tracked_file}"; then
    VIOLATIONS=1
  fi
done < <(git ls-files)

if [[ "${VIOLATIONS}" -ne 0 ]]; then
  exit 1
fi

echo "[OK] No tracked .env files or leaked secret patterns found"
