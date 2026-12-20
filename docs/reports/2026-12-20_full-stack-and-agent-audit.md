# 백엔드 계층 · 프론트엔드 컴포넌트 · 비즈니스 로직 · 에이전트 분배 전수 감사 보고서

2026-12-20 · 상태: **현행** · 관련: [status](../status.md) · [decisions](../decisions.md) · [보안·갭 분석 보고서](2026-12-20_security-audit-and-model-hub-gap.md)

> **정정 · 반영 메모 (2026-12-20)**: 아래 감사에서 식별한 백엔드 High 4건 + 읽기 `*_queries.py` 분리(`TodoQueries.list_todos`, `AdminQueries.list_users`), 프론트엔드 High 3건 + `AdminDashboardView` `created_at=null` 방어 + `TodoToolbarAndComposer` 분할([`TodoFilterToolbar.tsx`](../../frontend/src/features/todos/TodoFilterToolbar.tsx#L1) · [`TodoComposerForm.tsx`](../../frontend/src/features/todos/TodoComposerForm.tsx#L1)) + 미사용 패키지 3종 제거, 그리고 `.claude/agents/*.md` 5역할 표준 현행화를 모두 반영 완료했다.

## 한 장 요약

실배포 완료 직후 시점에서 **① `model-hub` 기준 백엔드 계층·DB 정합성, ② 프론트엔드 아토믹 컴포넌트·UX 로직, ③ 작업 에이전트 정의 및 실제 분배 실태** 세 축을 독립 읽기 전용 감사 에이전트 2명과 교차 검증으로 전수 점검했다.

- **백엔드 계층 및 로직**: 라우터(`endpoints/`)는 DB 직접 접근 `0건`으로 깨끗하지만, 읽기 메서드가 `*_service.py` 에 혼재(`R3/C2/C3` 미완결)하고, **High 4건**(캘린더 멀티데이 기간 겹침 조회 누락, `priority`/`category` 명시 `null` 주입 시 `500`, 최초 로그인 동시 `_upsert_profile` 경합 `500`, Rate Limit `X-Forwarded-For` IP 스푸핑/메모리 상한 우회) 및 **ORM ↔ Alembic `nullable`/`server_default` 드리프트**를 확인했다.
- **프론트엔드 컴포넌트 및 로직**: 계층 역참조(`ui`/`molecules`/`lib` → `features`)는 `0건`이나, **High 3건**(CRUD 실패 시 `console.error` 만 남기고 사용자 안내 없는 조용한 실패, Tailwind v3 에 없는 `sm:grid-cols-14`/`md:grid-cols-35`/`shadow-xs` 클래스로 35일 스트립 붕괴, UTC 문자열 슬라이싱으로 인한 타임존 하루 밀림)과 `TodoToolbarAndComposer` 24개 props 드릴링 · `AdminDashboardView` `created_at=null` 시 `1970-01-01` 표시 결함을 확인했다.
- **작업 에이전트 구분 및 분배**: `.claude/agents/*.md` 7개 파일에 구식 모델명(`claude-opus-5-5`, `gemini-4-argon`, `gemini-3.8-flash`, `sonnet`)과 구 디자인·경로(`#18865B`, `TodosPageClient.tsx`)가 남아 있고, 직전 구현 턴에서 독립 읽기 전용 `Auditor` 리뷰 게이트를 생략한 것이 위 High 결함이 사전에 걸러지지 않은 직접 원인이었다.

```mermaid
flowchart LR
    subgraph BE["백엔드 감사 (High 4 · Medium 4)"]
        B1["계층: get_todos · get_all_users<br/>service에 읽기 혼재"]
        B2["로직: 캘린더 span 겹침 누락 ·<br/>null 주입 500 · upsert 경합 500"]
        B3["보안/스키마: Rate Limit IP 스푸핑 ·<br/>ORM↔Alembic 드리프트"]
    end
    subgraph FE["프론트엔드 감사 (High 3 · Medium 4)"]
        F1["계층: 역참조 0건 (PASS)<br/>Toolbar 24 props · 미사용 패키지 3종"]
        F2["로직/UI: CRUD 조용한 실패 ·<br/>grid-cols-35 미생성 · 타임존 불일치"]
        F3["관리자: created_at null 1970년 ·<br/>profile-sync 2회 중복"]
    end
    subgraph AG["에이전트 분배 감사"]
        A1["정의 파일: 구식 모델명·구 경로 잔존<br/>(agy 5역할 Neon/Helium/Carbon 미동기화)"]
        A2["운용: Scout는 격리 위임했으나<br/>구현 후 독립 Auditor 리뷰 생략"]
    end

    style BE fill:#8b1e1e,stroke:#f85149,color:#ffffff
    style FE fill:#8b1e1e,stroke:#f85149,color:#ffffff
    style AG fill:#7a5a00,stroke:#d29922,color:#ffffff
```

---

## 1. 백엔드 `model-hub` 계층 대조 및 비즈니스 로직 감사 결과

| 등급 | 구분 | 위치 | 실측 결함 및 영향 |
|---|---|---|---|
| **High** | 비즈니스 로직 | [`todo_queries.py:28-37`](../../backend/app/services/todo_queries.py#L28-L37) | `Todo.due_date.between(window_start, window_end)` 만 검사해 `started_on` 을 무시한다. 이번 달에 시작해 다음 달에 끝나는 멀티데이 일정(`started_on <= to_date AND due_date >= from_date`)이 누락되고, `.limit()` 앞 `order_by` 가 없어 절단 순서가 비결정적이다. |
| **High** | 스키마·비즈니스 로직 | [`schemas/todo.py:15-16`](../../backend/app/schemas/todo.py#L15-L16), [`todo_service.py:39`](../../backend/app/services/todo_service.py#L39), [`:60`](../../backend/app/services/todo_service.py#L60) | `priority`/`category` 가 `Optional` 로 선언돼 클라이언트가 명시적으로 `null` 을 보내면 `exclude_unset=True` 를 통과해 `NOT NULL` 컬럼에 `NULL` 을 써서 `500 IntegrityError` 가 난다. |
| **High** | 동시성·인증 로직 | [`auth_service.py:10-53`](../../backend/app/services/auth_service.py#L10-L53) | `SELECT` → `INSERT` → `commit()` 에 `IntegrityError` 재조회 처리가 없어 동시 최초 로그인 또는 DB 트리거([`2b4f0f7ac9e1`](../../backend/alembic/versions/2b4f0f7ac9e1_add_auth_users_profile_sync_trigger.py#L24-L44))와 경합 시 `500` 이 발생한다. `profile.email != email` 비교도 대소문자 구분이라 `ensure_configured_admin` 과 어긋난다. |
| **High** | 보안·미들웨어 | [`rate_limit.py:16-30`](../../backend/app/core/rate_limit.py#L16-L30), [`:56-69`](../../backend/app/core/rate_limit.py#L56-L69) | 신뢰 프록시 검증 없이 `cf-connecting-ip` 와 `x-forwarded-for` 첫 홉을 그대로 신뢰해 클라이언트가 헤더 위조로 Rate Limit 을 우회할 수 있고, 단일 60초 윈도우 내 신규 IP 폭주 시 만료 키만 정리하므로 `_hits` 딕셔너리가 `MAX_TRACKED_CLIENTS`(10,000)를 넘어 증가할 수 있다. |
| **High** | ORM↔DB 드리프트 | [`models/todo.py:35-49`](../../backend/app/models/todo.py#L35-L49), [`705bbe66663c:35-39`](../../backend/alembic/versions/705bbe66663c_initial_migration.py#L35-L39) | ORM 은 `status`/`priority` 를 `nullable=False, server_default=...` 및 `String(200)`/`String(2000)` 으로 선언하지만 초기 마이그레이션 물리 스키마는 `nullable=True`, `server_default` 없음, 길이 무제한 `VARCHAR` 다. 부분 인덱스 `ix_todos_user_due_live` 도 ORM `__table_args__` 에 빠져 있다. |
| **Medium** | 계층 분리 (`R3/C2/C3`) | [`todo_service.py:16-23`](../../backend/app/services/todo_service.py#L16-L23), [`admin_service.py:17-31`](../../backend/app/services/admin_service.py#L17-L31) | 읽기 전용 조회인 `TodoService.get_todos` 와 `AdminService.get_all_users` 가 `*_queries.py` 로 분리되지 않고 쓰기 서비스 파일에 혼재한다. |
| **Medium** | 타임존·정합성 | [`todo_service.py:64-68`](../../backend/app/services/todo_service.py#L64-L68), [`admin_service.py:34-54`](../../backend/app/services/admin_service.py#L34-L54) | naive `due_date` 허용으로 날짜 경계 비교 시 하루 오차 가능성; `AdminService.delete_user` 가 Supabase Auth 를 먼저 지운 뒤 DB 실패 시 고아 행 잔존. |

---

## 2. 프론트엔드 컴포넌트 계층 및 비즈니스 로직 감사 결과

- **아토믹 4층 의존성 경계**: **PASS** (`components/ui`, `molecules`, `layout`, `providers`, `lib` 에서 `features/` 역참조 `0건`).

| 등급 | 구분 | 위치 | 실측 결함 및 영향 |
|---|---|---|---|
| **High** | 비즈니스 로직·UX | [`useTodosWorkspace.ts:137-192`](../../frontend/src/features/todos/useTodosWorkspace.ts#L137-L192) | `handleAddTodo` · `handleToggleTodo` · `handleAssignDateToTodo` · `handleDeleteTodo` 가 API 실패 시 `console.error` 만 남기고 화면에 어떤 오류 안내도 띄우지 않는다. 특히 `started_on > due_date` 로 추가·날짜 배정 시 백엔드 `400` 이 조용히 삼켜진다. |
| **High** | 스타일·레이아웃 버그 | [`ScheduleMiniStrip.tsx:55`](../../frontend/src/features/todos/ScheduleMiniStrip.tsx#L55), [`button.tsx:16`](../../frontend/src/components/ui/button.tsx#L16), [`segmented-toggle.tsx:49`](../../frontend/src/components/ui/segmented-toggle.tsx#L49) | Tailwind v3 는 `grid-cols-1~12` 만 생성하므로 `sm:grid-cols-14 md:grid-cols-35` 가 아예 CSS 로 빌드되지 않아 35일 스트립이 7열로 무너진다. `shadow-xs` 도 Tailwind v4 전용 클래스라 v3.3 에서 무시된다. |
| **High** | 날짜·타임존 불일치 | [`useTodosWorkspace.ts:119-121`](../../frontend/src/features/todos/useTodosWorkspace.ts#L119-L121), [`calendar-math.ts:10-19`](../../frontend/src/features/todos/calendar-math.ts#L10-L19) | 저장 시 로컬 `09:00` 을 `toISOString()`(UTC)으로 보내고, 읽을 때 `extractIsoDatePart` 가 UTC 앞 10글자를 잘라 UTC+10 이상 타임존이나 자정 부근 시각에서 하루 앞당겨지는 불일치가 발생한다. |
| **Medium** | 관리자 UI 결함 | [`AdminDashboardView.tsx:24`](../../frontend/src/features/admin/AdminDashboardView.tsx#L24), [`:42`](../../frontend/src/features/admin/AdminDashboardView.tsx#L42), [`:200`](../../frontend/src/features/admin/AdminDashboardView.tsx#L200), [`:222`](../../frontend/src/features/admin/AdminDashboardView.tsx#L222) | `created_at` 이 `null` 일 때 `new Date(null)` 이 `1970-01-01` 을 출력한다. `/admin/users` 100명 초과 페이지네이션 UI 가 없고, 삭제 버튼 비활성 조건이 현재 로그인 유저 ID 가 아닌 `role === 'admin'` 에 의존한다. |
| **Medium** | API·인증 중복 | [`useTodosWorkspace.ts:68`](../../frontend/src/features/todos/useTodosWorkspace.ts#L68), [`admin/page.tsx:16`](../../frontend/src/app/admin/page.tsx#L16), [`AuthProvider.tsx:45`](../../frontend/src/providers/AuthProvider.tsx#L45) | 캘린더 화면이 백엔드 `from_date`/`to_date` 쿼리를 쓰지 않고 전체 목록을 클라이언트 필터링하며, `/admin` 진입 시 SSR 과 `AuthProvider` 가 `POST /auth/profile-sync` 를 중복 호출한다. |
| **Medium** | 컴포넌트 설계 | `TodoToolbarAndComposer.tsx` (현 [`TodoFilterToolbar.tsx`](../../frontend/src/features/todos/TodoFilterToolbar.tsx#L1) · [`TodoComposerForm.tsx`](../../frontend/src/features/todos/TodoComposerForm.tsx#L1) 로 분할) | 툴바(뷰·필터·검색)와 작성 폼(5개 필드·제출)이 한 컴포넌트에 묶여 **24개 props** 를 전달받았다. |
| **Low** | 의존성·위생 | [`frontend/package.json:18`](../../frontend/package.json#L18), [`:25`](../../frontend/package.json#L25), [`:29`](../../frontend/package.json#L29), [`Navbar.tsx:17-21`](../../frontend/src/components/layout/Navbar.tsx#L17-L21) | `@radix-ui/react-separator` · `date-fns` · `react-calendar` 미사용 패키지 3종 잔존; 로그아웃 시 `clearCachedSession()` 명시 호출 권장. |

---

## 3. 작업 에이전트 구분 및 실제 분배 점검

### 3.1. `.claude/agents/` 정의 파일과 Antigravity(`agy`) 글로벌 규칙 불일치

| 에이전트 파일 | 현재 기재된 모델/내용 | 문제점 |
|---|---|---|
| [`backend-dev.md`](../../.claude/agents/backend-dev.md#L1) | `model: gemini-4-argon` | Antigravity 현행 배치(`Gemini Neon (High)` 구현 / `Gemini Carbon (High)` 고위험 설계)와 불일치 |
| [`frontend-dev.md`](../../.claude/agents/frontend-dev.md#L1) | `model: gemini-3.8-flash` (`Model="flash"`), `#18865B`, `TodosPageClient.tsx` | `flash` 별칭은 `Hydrogen` 으로 해석되어 금지(글로벌 규칙) · 구 디자인/구 경로 지시 잔존 |
| [`html-mockup-writer.md`](../../.claude/agents/html-mockup-writer.md#L1) | `model: gemini-3.8-flash`, `#18865B` | 구 모델명 및 구 디자인 팔레트 잔존 |
| [`code-reviewer.md`](../../.claude/agents/code-reviewer.md#L1), [`auth-security-reviewer.md`](../../.claude/agents/auth-security-reviewer.md#L1) | `model: claude-opus-5-5` | Claude Code 전용 모델명 잔존 (`agy` `Auditor` 표준 = `Gemini Neon (High)`) |
| [`verifier.md`](../../.claude/agents/verifier.md#L1) | `model: sonnet`, 구 검증 명령(`npm run lint` 만 명시) | `agy` `Runner` 표준(`Gemini Helium (High)`) 및 통합 게이트 `tools/quality_check.py` 미반영 |

### 3.2. 이 세션의 실제 에이전트 분배 자가 진단

- **잘 된 분배**: 보안 감사 · 구조/린트 조사 · 이번 백엔드/프론트엔드 전수 감사는 물리 Read-Only `research` (`Gemini Helium (Medium)`) 서브에이전트에 병렬 격리 위임해 메인 컨텍스트 오염을 막았다.
- **미흡했던 분배**: 앞선 보안 보강 · 아토믹 재편 · 파스텔 연두 UI 리메이크 구현과 단계 종료 리뷰를 독립 `Worker` / `Auditor` 에이전트에 위임하지 않고 메인 세션(`Neon`)이 직접 구현·자체 확인만 수행했다. 독립 `Auditor` 교차 검증이 빠지면서 위 High 비즈니스 로직 결함 7건이 구현 직후에 걸러지지 않았다.

---

## 4. 확인 못 한 것

- 실제 라이브 Supabase `Todos` 테이블의 기존 행에 `status IS NULL` 또는 `priority IS NULL` 데이터가 있는지 여부는 읽기 검증 쿼리를 돌리지 않아 미확인이다(후속 마이그레이션으로 `NOT NULL` 을 잠그기 전 `UPDATE ... WHERE status IS NULL` 백필이 필요하다).
