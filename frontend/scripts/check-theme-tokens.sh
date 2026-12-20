#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
FRONTEND_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"

RAW_HEX_PATTERN='(bg|text|border|ring)-\[#[0-9a-fA-F]{3,8}\]'
SUPPRESSION_PATTERN='eslint-disable|@ts-ignore|@ts-expect-error'

scan_paths() {
  local target_paths=("$@")
  local violations=0

  if grep -rnE "${RAW_HEX_PATTERN}" "${target_paths[@]}" 2>/dev/null; then
    echo "[FAIL] Raw HEX Tailwind utility detected outside ui/ tokens. Use semantic tokens in globals.css."
    violations=1
  fi

  if grep -rnE "${SUPPRESSION_PATTERN}" "${target_paths[@]}" 2>/dev/null; then
    echo "[FAIL] Lint/type suppression directive detected (WF-6)."
    violations=1
  fi

  return "${violations}"
}

if [[ "${1:-}" == "--selftest" ]]; then
  TMP_DIR="$(mktemp -d)"
  trap 'rm -rf "${TMP_DIR}"' EXIT
  printf 'export const Demo = () => <div className="bg-[#18865b]" />;\n' > "${TMP_DIR}/bad-hex.tsx"
  if scan_paths "${TMP_DIR}/bad-hex.tsx" >/dev/null 2>&1; then
    echo "[SELFTEST FAIL] Failed to detect raw HEX class"
    exit 1
  fi
  printf '// eslint-disable-next-line\nexport const clean = 1;\n' > "${TMP_DIR}/bad-suppress.ts"
  if scan_paths "${TMP_DIR}/bad-suppress.ts" >/dev/null 2>&1; then
    echo "[SELFTEST FAIL] Failed to detect eslint-disable"
    exit 1
  fi
  printf 'export const Good = () => <div className="bg-primary text-primary-foreground" />;\n' > "${TMP_DIR}/good.tsx"
  if ! scan_paths "${TMP_DIR}/good.tsx" >/dev/null 2>&1; then
    echo "[SELFTEST FAIL] False positive on clean semantic token component"
    exit 1
  fi
  echo "[OK] check-theme-tokens selftest passed (red-check verified)"
  exit 0
fi

TARGET_DIRS=(
  "${FRONTEND_ROOT}/src/app"
  "${FRONTEND_ROOT}/src/components/ui"
  "${FRONTEND_ROOT}/src/components/layout"
  "${FRONTEND_ROOT}/src/components/molecules"
  "${FRONTEND_ROOT}/src/features"
  "${FRONTEND_ROOT}/src/providers"
  "${FRONTEND_ROOT}/src/lib"
)

EXISTING_FILES=()
for dir_path in "${TARGET_DIRS[@]}"; do
  if [[ -d "${dir_path}" ]]; then
    while IFS= read -r file_path; do
      EXISTING_FILES+=("${file_path}")
    done < <(find "${dir_path}" -type f \( -name '*.ts' -o -name '*.tsx' \) ! -name '*.test.ts' ! -name '*.test.tsx')
  fi
done

if [[ "${#EXISTING_FILES[@]}" -eq 0 ]]; then
  echo "[FAIL] No frontend TypeScript files found to scan"
  exit 1
fi

scan_paths "${EXISTING_FILES[@]}"
echo "[OK] Theme tokens and suppression guard passed (${#EXISTING_FILES[@]} files)"
