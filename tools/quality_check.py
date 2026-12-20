#!/usr/bin/env python3
"""Repository-wide quality gate mirroring model-hub CI checks.

Runs docs checks, secret guards, backend lint/type/tests, and frontend lint/type/tokens/tests.
Usage: python3 tools/quality_check.py [--skip-mermaid]
"""

import argparse
import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def run_step(title: str, command: list[str], cwd: Path, extra_env: dict[str, str] | None = None) -> None:
    print(f"\n==> {title}")
    env = os.environ.copy()
    if extra_env:
        env.update(extra_env)
    result = subprocess.run(command, cwd=str(cwd), env=env)
    if result.returncode != 0:
        print(f"[FAIL] {title} (exit code {result.returncode})")
        sys.exit(result.returncode)


def main() -> None:
    parser = argparse.ArgumentParser(description="Run repository quality gates.")
    parser.add_argument("--skip-mermaid", action="store_true", help="Skip mermaid-cli rendering check")
    args = parser.parse_args()

    docs_command = ["python3", "tools/docs_check.py"]
    if args.skip_mermaid:
        docs_command.append("--no-mermaid")

    run_step("Docs check (links, index, headers, decision IDs)", docs_command, ROOT)
    run_step("Secrets guard selftest (red-check)", ["bash", "tools/check_no_env_secrets.sh", "--selftest"], ROOT)
    run_step("Secrets guard scan", ["bash", "tools/check_no_env_secrets.sh"], ROOT)
    run_step("Backend code shape inspection", ["python3", "tools/code_shape.py", "backend/app"], ROOT)

    backend_dir = ROOT / "backend"
    backend_env = {"ENVIRONMENT": "local", "PYTHONPATH": "."}
    run_step(
        "Backend ruff lint",
        ["uv", "run", "--no-project", "--python", "3.11", "--with", "ruff", "ruff", "check", "app", "tests"],
        backend_dir,
    )
    run_step(
        "Backend ruff format check",
        [
            "uv",
            "run",
            "--no-project",
            "--python",
            "3.11",
            "--with",
            "ruff",
            "ruff",
            "format",
            "--check",
            "app",
            "tests",
        ],
        backend_dir,
    )
    run_step(
        "Backend mypy typecheck",
        [
            "uv",
            "run",
            "--no-project",
            "--python",
            "3.11",
            "--with-requirements",
            "requirements.txt",
            "--with",
            "mypy",
            "mypy",
            "app",
        ],
        backend_dir,
        backend_env,
    )
    run_step(
        "Backend pytest & architecture harness",
        [
            "uv",
            "run",
            "--no-project",
            "--python",
            "3.11",
            "--with-requirements",
            "requirements.txt",
            "pytest",
            "tests/",
            "-q",
        ],
        backend_dir,
        backend_env,
    )

    frontend_dir = ROOT / "frontend"
    run_step(
        "Frontend theme tokens guard selftest (red-check)",
        ["bash", "scripts/check-theme-tokens.sh", "--selftest"],
        frontend_dir,
    )
    run_step("Frontend verify (lint, typecheck, tokens, vitest)", ["npm", "run", "verify"], frontend_dir)

    print("\n[OK] All repository quality gates passed.")


if __name__ == "__main__":
    main()
