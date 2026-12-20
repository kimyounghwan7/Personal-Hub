import ast
from pathlib import Path

from app.models.todo import Todo
from app.schemas.todo import TodoCreate, TodoResponse, TodoUpdate

BACKEND_APP_ROOT = Path(__file__).resolve().parent.parent / "app"
ENDPOINTS_DIR = BACKEND_APP_ROOT / "api" / "v1" / "endpoints"
ALLOWED_AUTH_DEPENDENCIES = {
    "get_current_authenticated_user",
    "get_current_authenticated_profile",
    "get_current_approved_profile",
    "get_current_admin_profile",
}


def find_forbidden_db_calls_in_source(source_code: str) -> list[str]:
    tree = ast.parse(source_code)
    violations: list[str] = []

    for node in ast.walk(tree):
        if isinstance(node, ast.Call) and isinstance(node.func, ast.Attribute):
            owner = node.func.value
            method_name = node.func.attr
            if isinstance(owner, ast.Name) and owner.id == "db":
                if method_name in {"query", "add", "delete", "commit", "execute"}:
                    violations.append(f"line {node.lineno}: db.{method_name}()")

    return violations


def find_unauthenticated_routes_in_source(source_code: str) -> list[str]:
    tree = ast.parse(source_code)
    violations: list[str] = []

    for node in ast.walk(tree):
        if not isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
            continue
        is_route = any(
            isinstance(decorator, ast.Call)
            and isinstance(decorator.func, ast.Attribute)
            and isinstance(decorator.func.value, ast.Name)
            and decorator.func.value.id == "router"
            for decorator in node.decorator_list
        )
        if not is_route:
            continue

        dependency_names: set[str] = set()
        for default_expr in node.args.defaults:
            if (
                isinstance(default_expr, ast.Call)
                and isinstance(default_expr.func, ast.Name)
                and default_expr.func.id == "Depends"
                and default_expr.args
                and isinstance(default_expr.args[0], ast.Name)
            ):
                dependency_names.add(default_expr.args[0].id)

        if not (dependency_names & ALLOWED_AUTH_DEPENDENCIES):
            violations.append(f"line {node.lineno}: {node.name}")

    return violations


def find_naive_datetime_or_print_calls(source_code: str) -> list[str]:
    tree = ast.parse(source_code)
    violations: list[str] = []

    for node in ast.walk(tree):
        if not isinstance(node, ast.Call):
            continue
        if isinstance(node.func, ast.Name) and node.func.id == "print":
            violations.append(f"line {node.lineno}: print()")
            continue
        if isinstance(node.func, ast.Attribute) and isinstance(node.func.value, ast.Name):
            if node.func.value.id == "datetime" and node.func.attr == "utcnow":
                violations.append(f"line {node.lineno}: datetime.utcnow()")
            if (
                node.func.value.id == "datetime"
                and node.func.attr == "now"
                and not node.args
                and not node.keywords
            ):
                violations.append(f"line {node.lineno}: datetime.now()")

    return violations


def find_suppression_comments(source_code: str) -> list[str]:
    violations: list[str] = []
    for line_number, line_text in enumerate(source_code.splitlines(), start=1):
        lowered = line_text.lower()
        if "# noqa" in lowered or "# type: ignore" in lowered:
            violations.append(f"line {line_number}: suppression comment")
    return violations


def test_endpoints_do_not_call_db_query_or_commit_directly():
    endpoint_files = sorted(ENDPOINTS_DIR.glob("*.py"))
    assert endpoint_files, "Expected endpoint files under app/api/v1/endpoints"

    for file_path in endpoint_files:
        if file_path.name == "__init__.py":
            continue
        source_text = file_path.read_text(encoding="utf-8")
        violations = find_forbidden_db_calls_in_source(source_text)
        assert not violations, f"R3/C1 violation in {file_path.name}: {violations}"


def test_all_api_endpoints_require_auth_dependency():
    endpoint_files = sorted(ENDPOINTS_DIR.glob("*.py"))
    assert endpoint_files

    for file_path in endpoint_files:
        if file_path.name == "__init__.py":
            continue
        source_text = file_path.read_text(encoding="utf-8")
        violations = find_unauthenticated_routes_in_source(source_text)
        assert not violations, f"Auth boundary violation in {file_path.name}: {violations}"


def test_backend_app_has_no_naive_datetime_print_or_suppression_comments():
    app_files = sorted(BACKEND_APP_ROOT.rglob("*.py"))
    assert app_files

    for file_path in app_files:
        source_text = file_path.read_text(encoding="utf-8")
        runtime_violations = find_naive_datetime_or_print_calls(source_text)
        assert not runtime_violations, f"{file_path.relative_to(BACKEND_APP_ROOT)}: {runtime_violations}"
        suppression_violations = find_suppression_comments(source_text)
        assert not suppression_violations, (
            f"{file_path.relative_to(BACKEND_APP_ROOT)}: {suppression_violations}"
        )


def test_todo_model_s2_docstring_and_s7_soft_delete_columns():
    assert Todo.__doc__ and "S2:" in Todo.__doc__, "S2: Todo docstring must declare duplicate-allowed intent"

    column_names = set(Todo.__table__.columns.keys())
    required_soft_delete = {"deleted_at", "deleted_by", "delete_reason"}
    missing_soft_delete = required_soft_delete - column_names
    assert not missing_soft_delete, f"S7: Missing soft-delete columns on Todo: {missing_soft_delete}"

    required_calendar_cols = {"started_on", "due_date", "category"}
    missing_calendar_cols = required_calendar_cols - column_names
    assert not missing_calendar_cols, f"ARCH-5: Missing calendar columns on Todo: {missing_calendar_cols}"

    response_fields = set(TodoResponse.model_fields.keys())
    assert {"id", "user_id", "title", "started_on", "due_date", "category", "status"} <= response_fields


def test_todo_input_schemas_enforce_max_length():
    for schema_cls in (TodoCreate, TodoUpdate):
        for field_name in ("title", "description"):
            field_info = schema_cls.model_fields[field_name]
            metadata_repr = repr(field_info.metadata)
            assert "MaxLen" in metadata_repr, (
                f"CS-3 violation: {schema_cls.__name__}.{field_name} must specify max_length"
            )


def test_red_check_detectors_catch_simulated_violations():
    broken_router_code = """
@router.get("/open")
def bad_endpoint(db):
    return db.query(Todo).all()
"""
    assert find_forbidden_db_calls_in_source(broken_router_code) == ["line 4: db.query()"]
    assert find_unauthenticated_routes_in_source(broken_router_code) == ["line 3: bad_endpoint"]

    broken_runtime_code = """
from datetime import datetime
def bad_runtime():
    print("leak")  # noqa: T201
    return datetime.now(), datetime.utcnow()
"""
    assert find_naive_datetime_or_print_calls(broken_runtime_code) == [
        "line 4: print()",
        "line 5: datetime.now()",
        "line 5: datetime.utcnow()",
    ]
    assert find_suppression_comments(broken_runtime_code) == ["line 4: suppression comment"]
