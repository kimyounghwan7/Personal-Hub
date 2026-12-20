# 보안 전수 점검 및 `model-hub` 린트 · 워크플로우 · 디자인 구조 갭 분석 보고서

2026-12-20 · 상태: **현행** · 관련: [status](../status.md) · [decisions](../decisions.md) · [과금 폭탄 방지 배포 런북](../runbooks/cost-safe-deployment.md) · [디자인 아톰 보고서](2026-10-25_design-atoms-and-system-redesign.md)

> **정정 · 반영 메모 (2026-12-20)**: 이 보고서에서 식별한 보안 보강(CS-5) · `model-hub` 급 린트/CI(WF-10) · 아토믹 4층 디렉토리 재편(ARCH-6)을 완료했다. 아래 표의 당시 프론트엔드 파일 중 죽은 레거시 `CalendarView.tsx` 는 삭제되었고, `LoginPageClient.tsx` → [`LoginView.tsx`](../../frontend/src/features/auth/LoginView.tsx#L1), `TodosPageClient.tsx` → [`TodosWorkspace.tsx`](../../frontend/src/features/todos/TodosWorkspace.tsx#L1) 로 이관되었다.

## 한 장 요약

실전 배포 직전 시점에서 저장소 전체를 **보안 경계 · `model-hub` 기준 린트/워크플로우 · `design-md` 기반 아토믹 및 디렉토리 구조** 세 축으로 전수 점검했다.

- **보안 점검 결과**: 핵심 인증·권한 경계(로컬 `HS256` JWT 검증, `is_approved`/`role` RBAC, `Todo.user_id` 격리, `service_role` 격리, `.env` 미추적)는 정상 동작한다. 다만 프로덕션 배포 전 반드시 막아야 할 **High 1건(CSP `'unsafe-eval'` · `'unsafe-inline'` 및 `localhost` 허용)** 과 **Medium 7건(CORS 프로덕션 localhost 허용, 앱 레벨 Rate Limit/요청 본문 상한 부재, `MAX_TODOS_PER_USER` 동시성·소프트삭제 누적, 백슬래시 오픈 리다이렉트 `/\`, 미사용 Google Calendar 쓰기 OAuth 스코프, 관리자 서버 가드 오류 삼킴, 프로덕션 설정 검증 누락)** 을 확인했다.
- **`model-hub` 린트 · 워크플로우 대조 결과**: 현재 저장소에는 `.github/workflows/` CI 파이프라인, Python `ruff`/`mypy` 설정(`pyproject.toml`), 프론트엔드 `vitest` 단위 시험과 테마 토큰/라우트/짧은이름 자동 가드, env 시크릿 커밋 차단 스크립트가 빠져 있다.
- **아토믹 · 디렉토리 구조 점검 결과**: 점검 당시 `frontend/src/components/` 아래에 프로바이더 · 레이아웃 · 미사용 레거시(`CalendarView.tsx`) · 거대 페이지 클라이언트(`TodosPageClient.tsx` 692줄, 현 [`TodosWorkspace.tsx`](../../frontend/src/features/todos/TodosWorkspace.tsx#L1))가 평평하게 섞여 있었으며, [`app/page.tsx`](../../frontend/src/app/page.tsx#L1) 에 내부 디자인 실험명 노출과 Raw HEX 클래스 산재가 확인됐다.

```mermaid
flowchart LR
    subgraph Now["현재 상태 (ac47f58)"]
        S1["보안: 핵심 JWT/RBAC 양호<br/>CSP·CORS·OAuth·리다이렉트 보강 필요"]
        W1["워크플로우: 로컬 훅 5종만 존재<br/>CI·ruff·mypy·vitest·토큰가드 부재"]
        D1["프론트 구조: 692줄 단일 클라이언트<br/>레거시·레이아웃·기능 혼재"]
    end
    subgraph Target["배포 전 목표 상태"]
        S2["보안: 프로덕션 CSP/CORS 분리<br/>OAuth 최소권한·오픈리다이렉트·앱가드"]
        W2["워크플로우: model-hub 급<br/>GitHub Actions CI + ruff/mypy/vitest + 가드"]
        D2["프론트 구조: linear.app 구조 규칙<br/>Atoms/Molecules/Features/Layout 분리"]
    end
    S1 --> S2
    W1 --> W2
    D1 --> D2

    style S1 fill:#8b1e1e,stroke:#f85149,color:#ffffff
    style W1 fill:#7a5a00,stroke:#d29922,color:#ffffff
    style D1 fill:#7a5a00,stroke:#d29922,color:#ffffff
    style S2 fill:#1f6f3f,stroke:#3fb950,color:#ffffff
    style W2 fill:#1f6f3f,stroke:#3fb950,color:#ffffff
    style D2 fill:#1f6f3f,stroke:#3fb950,color:#ffffff
```

---

## 1. 보안 전수 점검 결과 (실측 근거)

### 1.1. 정상 확인된 통제 항목

- **JWT 로컬 서명 및 클레임 고정(로컬 검증 강제, CS-4)**: [`security.py:63-70`](../../backend/app/core/security.py#L63-L70) 에서 `algorithms=["HS256"]`, `audience`, `issuer`, `require: ["exp", "sub", "email", "aud", "iss"]` 를 강제하고, [`security.py:22-23`](../../backend/app/core/security.py#L22-L23) 에서 개발 폴백을 `development`/`local` 환경으로만 제한한다.
- **RBAC 및 계정 격리(가입 승인제, ARCH-1)**: 모든 To-Do 엔드포인트([`todos.py:15-65`](../../backend/app/api/v1/endpoints/todos.py#L15-L65))가 `get_current_approved_profile` 을 요구하고 서비스 쿼리([`todo_service.py:16`](../../backend/app/services/todo_service.py#L16), [`todo_queries.py:21-24`](../../backend/app/services/todo_queries.py#L21-L24))가 `user_id` 와 `deleted_at.is_(None)` 을 필터링한다. 관리자 API([`admin.py:12-42`](../../backend/app/api/v1/endpoints/admin.py#L12-L42))는 `get_current_admin_profile` 로 보호된다.
- **비밀키 격리 및 컨테이너 권한**: `.env` 는 git 미추적이며 `.gitignore` 및 `.dockerignore` 에 제외되어 있다. `SUPABASE_KEY`(`service_role`)는 프론트엔드에 존재하지 않으며, [`backend/Dockerfile:19-23`](../../backend/Dockerfile#L19-L23) 의 `prod` 타깃은 비루트 `appuser` 로 실행된다.

### 1.2. 발견된 보안 위험 지점

| 등급 | 항목 | 위치 | 문제 및 영향 |
|---|---|---|---|
| **High** | 프로덕션 CSP 약화 및 `localhost` 허용 | [`next.config.mjs:14-15`](../../frontend/next.config.mjs#L14-L15), [`:51`](../../frontend/next.config.mjs#L51) | 프로덕션에서도 `script-src` 에 `'unsafe-eval' 'unsafe-inline'` 을 허용하고 `connect-src` 에 `http://localhost:* http://127.0.0.1:*` 를 상시 열어 두어 XSS 방어력이 약화된다. |
| **Medium** | 프로덕션 CORS `localhost` 상시 개방 | [`main.py:35-46`](../../backend/app/main.py#L35-L46) | `ENVIRONMENT=production` 에서도 `http://localhost:3000` · `http://127.0.0.1:3000` 을 허용하고 `allow_methods=["*"]` · `allow_headers=["*"]` 로 과도하게 열려 있다. |
| **Medium** | 백슬래시 오픈 리다이렉트 우회 가능성 | [`auth-paths.ts:1-7`](../../frontend/src/lib/auth-paths.ts#L1-L7) | `nextPath.startsWith('//')` 만 차단하고 `/\` 로 시작하는 경로를 막지 않아 일부 브라우저 URL 정규화 시 외부 리다이렉트 위험이 남는다. |
| **Medium** | 미사용 Google Calendar 쓰기 OAuth 스코프 요청 | [`LoginView.tsx`](../../frontend/src/features/auth/LoginView.tsx#L73-L84) (당시 `LoginPageClient.tsx:76-84`) | Google 캘린더 동기화 기능이 비활성인데도 로그인 시 광범위한 읽기/쓰기 스코프(`https://www.googleapis.com/auth/calendar`)를 요청해 최소 권한 원칙을 위배한다. |
| **Medium** | 앱 레벨 Rate Limit 및 요청 본문 크기 상한 부재 | [`main.py:31-52`](../../backend/app/main.py#L31-L52), [`auth.py:12-23`](../../backend/app/api/v1/endpoints/auth.py#L12-L23), [`admin.py:12-18`](../../backend/app/api/v1/endpoints/admin.py#L12-L18) | Cloudflare WAF(앞단 방어선, CS-2)를 우회해 Render 원본 URL로 직접 요청이 들어올 때 앱 단의 속도 제한과 요청 크기 상한이 없어 DB 쓰기(`/auth/profile-sync`)와 대량 조회(`/admin/users`)에 노출된다. |
| **Medium** | `MAX_TODOS_PER_USER` 동시성(TOCTOU) 및 소프트삭제 행 누적 | [`todo_service.py:22-37`](../../backend/app/services/todo_service.py#L22-L37), [`:74-91`](../../backend/app/services/todo_service.py#L74-L91) | 건수 확인과 삽입 사이 잠금이 없고, 삭제 시 `deleted_at` 만 기록되어 반복 생성·삭제 시 Supabase Free 500MB 저장소가 무한 증가할 수 있다. |
| **Medium** | 프로덕션 설정 기동 검증 누락 | [`config.py:34-39`](../../backend/app/core/config.py#L34-L39) | 프로덕션에서 `ALLOW_SUPABASE_AUTH_FALLBACK=true` 이거나 짧은 `SUPABASE_JWT_SECRET` 이 들어와도 기동 시 fail-fast 하지 않는다. |
| **Medium** | 관리자 서버 가드 예외 삼킴 | [`admin/page.tsx:13-27`](../../frontend/src/app/admin/page.tsx#L13-L27) | `getServerProfile()` 실패 시 예외를 삼키고 `<AdminDashboardClient />` 셸을 그대로 렌더링한다(실제 데이터는 백엔드 RBAC가 차단하지만 관리자 UI 구조가 노출됨). |
| **Low** | 프로덕션 OpenAPI 문서 노출 및 기동 로그 원문 출력 | [`main.py:26-27`](../../backend/app/main.py#L26-L27), [`:31`](../../backend/app/main.py#L31) | 프로덕션에서 `/docs`, `/redoc`, `/openapi.json` 이 열려 있고 DB 예외 원문이 로그에 기록된다. |
| **Low** | 관리자 삭제 시 외부 Auth 선삭제 후 DB 커밋 실패 정합성 | [`admin_service.py:26-32`](../../backend/app/services/admin_service.py#L26-L32) | Supabase Auth 계정을 먼저 지운 뒤 DB 삭제가 실패하면 고아 `Profiles`/`Todos` 행이 남는다. |
| **Low** | 보안 헤더 중복 및 폐기 헤더 사용 | [`middleware.ts:18-24`](../../frontend/src/middleware.ts#L18-L24) | 폐기된 `X-XSS-Protection` 헤더를 설정하며 `next.config.mjs` 의 헤더 집합과 불일치한다. |
| **Low** | `from_date` / `to_date` 단독 전달 시 필터 조용히 생략 | [`todos.py:23-31`](../../backend/app/api/v1/endpoints/todos.py#L23-L31) | 둘 중 하나만 전달하면 날짜 필터 없이 전체 목록을 반환한다. |
| **Low** | 백엔드 구버전 패키지 고정 | [`requirements.txt:1-12`](../../backend/requirements.txt#L1-L12) | `fastapi==0.103.1`, `pydantic==2.3.0`, `PyJWT==2.8.0` 등 구버전이 고정되어 있어 보안 패치 반영이 지연된다. |
| **Low** | 프로덕션 Compose 기본값 및 포트 노출 | [`docker-compose.prod.yml:7-8`](../../docker-compose.prod.yml#L7-L8), [`:16`](../../docker-compose.prod.yml#L16) | 백엔드 `:8000` 을 외부 바인딩하고 `FRONTEND_URL` 기본값이 `http://localhost:3000` 이다. |
| **Low** | 중복 승인 검사 및 `print()` 잔존 | [`security.py:130-137`](../../backend/app/core/security.py#L130-L137), [`supabase.py:6`](../../backend/app/db/supabase.py#L6) | `get_current_user_id` 에 중복 `is_approved` 검사가 있고 `supabase.py` 에 `print()` 가 남아 있다. |

---

## 2. `model-hub` 린트 · 하네스 · 워크플로우 대조 (갭 분석)

로컬 `model-hub` 저장소(`CLAUDE.md`, `.github/workflows/ci.yml`, `webapp/backend/pyproject.toml`, `webapp/frontend/package.json`, `scripts/`, `webapp/frontend/scripts/`)와 현재 저장소를 항목별로 비교했다.

| 영역 | `model-hub` 수준 | 현재 `To-do-BackendApp` | 갭 및 보강 필요 사항 |
|---|---|---|---|
| **Python 의존성 · 린트 · 타입** | `pyproject.toml` + `uv.lock` · `ruff check` · `ruff format --check` · `mypy` | [`backend/requirements.txt`](../../backend/requirements.txt#L1) 만 존재 (`ruff` · `mypy` · `pyproject.toml` 없음) | `backend/pyproject.toml` 도입, `ruff` + `mypy` 엄격 검사 추가 |
| **백엔드 아키텍처 하네스** | `tests/harness/` (전 엔드포인트 감사, 소프트삭제 훅/원시 SQL 검사, naive `datetime` 차단) | [`test_architecture_harness.py`](../../backend/tests/test_architecture_harness.py#L1-L69) (라우터 DB 호출, `S2`/`S7`, `max_length` 4건) | 전 엔드포인트 인증/RBAC 강제 · naive `datetime` 금지 · `print()` 금지 · 프로덕션 CORS/설정 하네스 확장 |
| **프론트엔드 린트 · 타입 · 시험** | `tsc --noEmit` · `vitest run` · `check-theme-tokens.sh` · `check-route-literals.sh` · `check-short-names.mjs` · Playwright 반응형 | [`frontend/package.json`](../../frontend/package.json#L1) (`next lint` 만 존재, `typecheck`/`vitest`/토큰 가드 없음) | `typecheck` 스크립트, `vitest` 단위 시험, Raw HEX/테마 토큰 가드 및 짧은 변수명 검사 추가 |
| **CI 파이프라인** | `.github/workflows/ci.yml` (`changes` · `backend` · `frontend` · `infra` · `backend-image`) | `.github/workflows/` 없음 (Copilot 메타 파일만 존재) | PR/push 자동 검증용 `.github/workflows/ci.yml` 신설 (백엔드·프론트·문서·시크릿 검사) |
| **시크릿 · 저장소 위생 가드** | `scripts/check-no-env-secrets.sh` · `scripts/check_short_names.py` · `scripts/check_comment_policy.py` | [`tools/docs_check.py`](../../tools/docs_check.py#L1) · [`tools/code_shape.py`](../../tools/code_shape.py#L1) · [`tools/comment_guard.py`](../../tools/comment_guard.py#L1) · [`tools/shape_guard.py`](../../tools/shape_guard.py#L1) | `.env`/시크릿 패턴 커밋 차단 가드 및 통합 품질 실행기(`tools/quality_check.py`) 추가 |

---

## 3. 디자인(`design-md`) · 아토믹 · 프로젝트 디렉토리 현황 진단

- **단일 `DESIGN.md` 구조 레퍼런스 선정**: `awesome-design-md` 의 `design-md/linear.app/DESIGN.md` 를 단독 구조 기준으로 선정했다. 이유: 무채색 계층 캔버스 + 1px 헤어라인 + 단일 강조색 원칙 + 4px 배수 간격 + 제품 UI 프리뷰 프레임 구조가 Personal Hub의 Tone 3 무채색 화이트/슬레이트(`#F4F6F8` / `#FFFFFF`) + 제이드 그린(`#18865B`) 대시보드·생산성 워크스페이스(Tone 3 기준점, ARCH-5)에 가장 잘 맞는다. Linear의 다크 색상·라벤더 포인트·고유 글꼴은 빌리지 않고 구조 규칙만 차용한다.
- **프론트엔드 컴포넌트 · 디렉토리 문제**:
  1. **평평한 혼재**: 당시 `frontend/src/components/` 최상위에 프로바이더(`AuthProvider.tsx`), 전역 레이아웃(`Navbar.tsx`), 죽은 레거시(`CalendarView.tsx` + `CalendarCustom.css`, 참조 0건), 화면 단위 클라이언트(`LoginPageClient.tsx` 240줄, `AdminDashboardClient.tsx` 241줄, `TodosPageClient.tsx` 692줄)가 구분 없이 섞여 있었다.
  2. **아토믹 계층 미완성**: `ui/`(9개 Atom) 바로 위에 692줄짜리 모놀리식 페이지 클라이언트가 놓여 있어, 반복되는 Molecule(필터 툴바, 검색 입력, 상태 배너, 빈 상태 카드, 섹션 헤더)과 Organism(일정 작성 모달/폼, 캘린더 그리드, 백로그 레일, 관리자 테이블) 경계가 흐렸다.
  3. **토큰 이탈 및 내부 용어 노출**: 당시 `app/page.tsx:76-86`(현 [`LandingView.tsx`](../../frontend/src/features/landing/LandingView.tsx#L1)) 에 내부 디자인 실험명(`Tone 3 Clean White & Deep Jade #18865B`)이 사용자 배지로 노출되어 있었고, `bg-[#f4f6f8]` · `text-[#191f28]` · `bg-[#18865b]` 같은 Raw HEX 유틸리티가 `globals.css` 시맨틱 토큰 대신 하드코딩되어 있었다.

---

## 4. 확인 못 한 것

- Supabase 프로젝트가 현재 일시 정지 상태이므로 실제 라이브 DB의 RLS(Row Level Security) 정책 및 `alembic current` 버전은 Restore 이후에 직접 확인해야 한다.
- 실제 Render/Vercel 대시보드 환경변수 및 Cloudflare WAF 규칙은 아직 배포 전이므로 실배포 단계에서 응답 헤더와 Rate Limit 차단 동작을 실측한다.
