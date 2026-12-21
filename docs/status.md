# status — 지금 어디까지 왔나

2026-12-21 · 상태: **현행** · 관련: [decisions](decisions.md) · [docs 색인](README.md) · [runbooks](runbooks/README.md) · [reports](reports/README.md)

**새 세션은 이 문서부터 읽는다.** 한 화면이 목표다 — 2절(지금 · 다음 · 정할 것)을 고치고, 이력에 한 줄을 더한다.

## 1. 목표와 단계

**목표**: Personal Hub(Next.js + FastAPI + Supabase) 웹서비스를 완성하고, **도메인 구매 · 실전 클라우드 배포 · 말도 안 되는 과금(비용 폭탄)이 절대 발생하지 않는 방어 구조와 위험 지점 학습 체계**를 구축한다.

```mermaid
flowchart LR
    A["1단계: 프로젝트 점검 및<br/>SLUDemo 형 워크플로우 이식"] --> B["2단계: 코드 위험 지점 보강 및<br/>미완성 기능(To-Do/스키마/CSP) 수정"]
    B --> C["3단계: shadcn/ui 도입 및<br/>빌드·린트·기능 점검"]
    C --> D["4단계: Render · Vercel 배포 및<br/>도메인 · Cloudflare WAF 연결"]
    style A fill:#1f6f3f,stroke:#3fb950,color:#ffffff
    style B fill:#1f6f3f,stroke:#3fb950,color:#ffffff
    style C fill:#1f6f3f,stroke:#3fb950,color:#ffffff
    style D fill:#1f6f3f,stroke:#3fb950,color:#ffffff
```

| 단계 | 상태 | 어디까지 |
|---|---|---|
| 1 프로젝트 점검 · 워크플로우 이식 | **끝**(2026-10-25) | 코드 정적 점검 · Mermaid 아키텍처 및 5대 과금 위험 지점 분석([보고서](reports/2026-10-25_project-inspection-and-cost-architecture.md)) · `SLUDemo` 방식 거버넌스 이식 완료 |
| 2 코드 위험 지점 · 기능 보강 | **끝**(2026-10-25) | `due_date` 타입(`Optional[datetime]`) 일치 · 입력 상한(`max_length`, `MAX_TODOS_PER_USER=500`, CS-3) · DB 커넥션 풀 상한 · 관리자 삭제 예외 은닉 · CSP 동적 허용 · To-Do 완료(`PUT`)/삭제(`DELETE`) 연결 · `pytest` 30개 통과 |
| 3 `shadcn/ui` 도입 · 빌드/린트 점검 | **끝**(2026-10-25) | 프론트엔드 `shadcn/ui` 설정(`components.json`, `lib/utils.ts`, CSS 변수 토큰) 및 7종 부품(`button`, `input`, `card`, `badge`, `table`, `checkbox`, `label`) 전 화면 적용 · `npm run lint` · `tsc --noEmit` · `next build` 통과 |
| 4 Render · Vercel 배포 · 도메인 연결 | **실배포 완료 · 도메인 선택 대기**(2026-12-20) | Render 백엔드(`https://personal-hub-api-5kyf.onrender.com`) + Vercel Hobby 프론트(`https://personal-hub-five-alpha.vercel.app`) 실배포 및 보안 헤더·CORS·413·인증 경계 실측 검증 완료 · 커스텀 도메인 및 Cloudflare WAF 연결은 선택 사항 |

## 2. 지금 · 다음 · 정할 것

**지금(2026-12-21)**:
- **인증·세션 재설계 및 실로그인 종단 검증 완료([교훈](lessons/supabase-es256-jwks-and-session-loop.md), 외부 Auth 호출 금지 결정 CS-4 보강)**:
  - 백엔드: `cryptography==44.0.2` 추가 · [`jwks.py`](../backend/app/core/jwks.py)(TTL 3600초 · 콜드스타트/빈키셋/TTL만료 장애 전 경로 60초 전역 쿨다운 · Last-Known-Good 보존 · `ES256`/`P-256` 커브 일치) · [`security.py`](../backend/app/core/security.py)(`alg` 엄격 분리 · `503` 장애 분리 · 토큰 비노출 안전 로깅) · [`config.py`](../backend/app/core/config.py)(`SUPABASE_JWT_SECRET=""` JWKS 전용 허용 + 플레이스홀더 `HS256` 차단).
  - 프론트엔드: [`supabase.ts`](../frontend/src/lib/supabase.ts) `signOutLocalSession` + `sessionEpoch` · [`api.ts`](../frontend/src/lib/api.ts) 실패 토큰 대조 캐시 정리 · [`AuthProvider.tsx`](../frontend/src/providers/AuthProvider.tsx) `profileRequestSeqRef` · [`LoginView.tsx`](../frontend/src/features/auth/LoginView.tsx) `expiredPurgeReady` + `profileStatus === 'ready'` 자동 이동 조건으로 3중 `401` 무한 루프 및 재로그인 경합을 원천 차단.
  - 독립 보안 검수(`Auth & Session Security Auditor`, 2회차 `PASS`), `tools/quality_check.py`(`pytest` 55 passed · `vitest` 17 passed · `mypy` 21 files · `eslint` 0경고), 로컬 프로덕션 동일 인증 모드(`ALLOW_SUPABASE_AUTH_FALLBACK=false`) 실로그인 `200 OK` 검증 완료 후 `origin/main` 실배포 반영.
- **배포 전 보안 경계 이중 방어(이중 보안 방어, CS-5) · `model-hub` 급 린트/하네스/CI(다층 품질 게이트, WF-10) · `design-md`(`linear.app/DESIGN.md` 구조 규칙) 기반 아토믹 및 디렉토리 재편(아토믹 4층 구조, ARCH-6)** 을 모두 완료했다:
  - **보안 점검 및 보강([점검 보고서](reports/2026-12-20_security-audit-and-model-hub-gap.md))**: 프로덕션 CSP `'unsafe-eval'`·`localhost` 제거 및 `frame-ancestors 'none'`, 프로덕션 CORS 단일 오리진·OpenAPI 비활성·설정 Fail-Fast([`config.py`](../backend/app/core/config.py)), 요청 본문 상한(64KB) + 슬라이딩 윈도우 Rate Limit([`rate_limit.py`](../backend/app/core/rate_limit.py)), 백슬래시 오픈 리다이렉트 차단([`auth-paths.ts`](../frontend/src/lib/auth-paths.ts)), 미사용 Google Calendar OAuth 스코프 제거, 관리자 서버 가드 Fail-Closed([`admin/page.tsx`](../frontend/src/app/admin/page.tsx)), 총 To-Do 행(소프트삭제 포함) 상한 적용.
  - **`model-hub` 급 품질 파이프라인**: [`backend/pyproject.toml`](../backend/pyproject.toml)(`ruff` + `mypy` + `pytest`, 억제 주석 0개), 확장 아키텍처 하네스([`test_architecture_harness.py`](../backend/tests/test_architecture_harness.py), 45 passed), 프론트엔드 `vitest`(7 passed) + [`check-theme-tokens.sh`](../frontend/scripts/check-theme-tokens.sh)(Red-check 포함), [`tools/check_no_env_secrets.sh`](../tools/check_no_env_secrets.sh), [`tools/quality_check.py`](../tools/quality_check.py), [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) 구축 완료.
  - **아토믹 4층 및 파스텔 연두·오각형 UI 리메이크(ARCH-6)**: 파스텔 연두색 Primary(`#9EE07A` + 딥 포레스트 차콜 `#182F13` 대비)와 오각형 브랜드 마크([`BrandMark`](../frontend/src/components/ui/brand-mark.tsx), [`icon.svg`](../frontend/src/app/icon.svg))를 기준으로 `ui/` 아톰 10종과 `molecules/` · `layout/` · `features/{landing,auth,todos,admin}` · `providers/` 전 화면을 리메이크하고, 죽은 레거시 `CalendarView` 와 `ui/` 포함 Raw HEX 하드코딩을 전면 제거했다.

- **Supabase DB 마이그레이션 반영 완료(2026-12-20)**: Supabase Restore 확인 후 `alembic upgrade head` (`2b4f0f7ac9e1` → `8c3e19a4d701`) 적용 완료 (`Todos` 15개 컬럼 및 부분 인덱스 `ix_todos_user_due_live` 실측 확인).

- **Render + Vercel Hobby 실전 배포 및 프로덕션 보안 검증 완료(2026-12-20)**:
  - 백엔드: `https://personal-hub-api-5kyf.onrender.com` (`GET /` 200, `/docs`·`/openapi.json` 404 차단, 비인증 `/api/v1/todos/` 401, 70KB 본문 413 차단, CORS Vercel 단일 오리진 허용 및 `localhost`/외부 오리진 400 차단 실측 완료).
  - 프론트엔드: `https://personal-hub-five-alpha.vercel.app` (프로덕션 CSP `'unsafe-eval'`/`localhost` 부재 및 Render API origin 포함, HSTS·`X-Frame-Options: DENY`·`Permissions-Policy` 확인, `/todos`·`/admin` 비인증 307 리다이렉트, 오픈 리다이렉트 차단, `service_role` 노출 0건, 실제 화면 캡처 확인).

**다음 할 것 (선택적 마무리)**:
1. 브라우저에서 `https://personal-hub-five-alpha.vercel.app/auth/login` 으로 관리자 계정 직접 로그인 → To-Do 생성/완료/삭제 및 `/admin` 대시보드 1회 실사용 확인.
2. 필요 시 커스텀 도메인 구매 및 Cloudflare DNS Proxy + `/api/*` Rate Limit 연결([런북](runbooks/cost-safe-deployment.md)), 추후 상시 운영 필요 시 AWS Lightsail 서울(`$5/월` 정액) 이관([비용 비교 보고서](reports/2026-12-20_cloud-deployment-cost-comparison.md)).

**지금 정해야 할 것 (사용자 확인 사항)**:
1. **커스텀 도메인 · Cloudflare WAF 연결 진행 여부**: 기본 주소(`vercel.app` / `onrender.com`)로 마무리할지, 커스텀 도메인과 Cloudflare WAF 까지 연결할지 결정한다.

## 3. 열린 문제 (해결 현황)

| 문제 | 위치 | 상태 |
|---|---|---|
| `due_date` 타입 불일치 (`date` vs ISO `datetime`) | `backend/app/schemas/todo.py`, `frontend/src/components/TodosPageClient.tsx` | **해결 완료**(2026-10-25, `Optional[datetime]` 통일 및 단위 시험 검증) |
| To-Do 완료 체크(`readOnly`) 및 삭제 버튼 미구현 | `frontend/src/components/TodosPageClient.tsx` | **해결 완료**(2026-10-25, `shadcn/ui` `Checkbox` · `Button` 으로 `PUT`/`DELETE` 연결) |
| 프로덕션 CSP `connect-src` 외부 백엔드 도메인 차단 | `frontend/next.config.mjs` | **해결 완료**(2026-10-25, `NEXT_PUBLIC_API_URL` origin 동적 추가) |
| API 입력 길이(`max_length`) 및 조회 `limit` 미설정 | `backend/app/schemas/todo.py`, `backend/app/services/todo_service.py` | **해결 완료**(2026-10-25, `Field(max_length=...)` 및 `MAX_TODOS_PER_USER=500` 적용) |
| 로컬 `frontend/node_modules` 및 ESLint/빌드 검증 | `frontend/` | **해결 완료**(2026-10-25, 의존성 설치 · `.eslintrc.json` 구성 · `npm run lint` 및 `next build` 통과) |

## 4. 이력

| 날짜 | 한 일 | 문서 |
|---|---|---|
| 2026-12-21 | Supabase `ES256` JWKS 로컬 검증(`JwksKeyStore` 60초 쿨다운 · LKG · `503` 분리 · `cryptography==44.0.2`) 및 프론트엔드 3중 `401` 무한 루프·세션 경합 차단 재설계·구현 + 독립 보안 검수 2회차 `PASS` + 로컬 실로그인 `200 OK` 확인 후 `origin/main` 실배포 반영 | [ES256·세션 루프 교훈](lessons/supabase-es256-jwks-and-session-loop.md) · [decisions (CS-4)](decisions.md) |
| 2026-12-20 | 백엔드·프론트엔드·에이전트 전수 감사 및 High 결함 일괄 수정(읽기 `*_queries.py` 분리 · 캘린더 멀티데이 겹침 · `null` 422 차단 · `_upsert_profile` 경합 복구 · `TRUST_CLOUDFLARE_HEADERS` + LRU Rate Limit · 프론트 CRUD 오류 알림 · `422` 배열 포맷팅 · Tailwind v3 35열 스트립 · UTC 정오 타임존 통일 · `.claude/agents/` 5역할 현행화) + 독립 읽기 전용 `Auditor` 리뷰 반영 완료 | [전수 감사 보고서](reports/2026-12-20_full-stack-and-agent-audit.md) |
| 2026-12-20 | Render(`personal-hub-api-5kyf.onrender.com`) + Vercel Hobby(`personal-hub-five-alpha.vercel.app`) 실배포 완료 및 프로덕션 CSP · CORS · 413 · OpenAPI 404 · 서버 가드 · 라이브 렌더링 실측 검증 통과 | [비용 비교 보고서](reports/2026-12-20_cloud-deployment-cost-comparison.md) · [배포 런북](runbooks/cost-safe-deployment.md) |
| 2026-12-20 | `origin/main` 푸시 및 GitHub Actions CI 검증 · Supabase Restore 후 `alembic upgrade head`(`8c3e19a4d701`) 적용 및 라이브 DB 15컬럼·부분 인덱스(`ix_todos_user_due_live`) 실측 확인 | [과금 폭탄 방지 배포 런북](runbooks/cost-safe-deployment.md) |
| 2026-12-20 | 배포 전 보안 전수 점검 및 이중 방어 보강(CS-5) · `model-hub` 급 `ruff`/`mypy`/`vitest`/토큰·시크릿 가드/GitHub Actions CI 구축(WF-10) · `design-md`(`linear.app`) 구조 규칙 기반 아토믹 4층 및 디렉토리 재편(ARCH-6) 완료 (`tools/quality_check.py` 전 항목 통과) | [보안·갭 분석 보고서](reports/2026-12-20_security-audit-and-model-hub-gap.md) · [decisions](decisions.md) |
| 2026-10-25 | 기준점 워크스페이스 기반 4계층 디자인 아톰(`Chip`, `SegmentedToggle`, `Button`, `Card`, `Input`) 재설계 · 랜딩 페이지(`app/page.tsx`) 동일 톤앤매너 개편 · 단독 HTML 아톰 카탈로그(`design-atoms-and-landing-mock.html`) 및 보고서 작성 | [디자인 아톰 재설계 보고서](reports/2026-10-25_design-atoms-and-system-redesign.md) |
| 2026-10-25 | Tone 3 무채색 화이트/슬레이트(`#F4F6F8`/`#FFFFFF`/`#E5E8EB`) + 진한 제이드 그린 Primary(`#18865B` / 파스텔 틴트 `#E6F4EE`) + 네이버페이 부동산(`fin.land.naver.com`) 스타일 UI를 프론트엔드 전체(`frontend-dev`)와 단독 HTML 목업(`html-mockup-writer`)에 동시 반영 완료 (`npm run lint` · `tsc` 통과) | [decisions (ARCH-5)](decisions.md) · [frontend.md](../.claude/rules/frontend.md) |
| 2026-10-25 | 기존 다크 네온 민트 톤 원인 진단 및 파스텔 그린 웹 UI 톤앤매너 5선 조사 보고서 작성 · `html-mockup-writer`(Flash 3.8)로 5개 테마 실시간 전환 단독 HTML 비교 목업(`drafts/mockups/pastel-green-5-tones-comparison.html`) 생성 | [파스텔 그린 5선 비교 보고서](reports/2026-10-25_pastel-green-5-tones-research.md) |
| 2026-10-25 | 백엔드(`backend-dev`: Gemini 4 Argon) · 프론트엔드(`frontend-dev`: Gemini 3.8 Flash) · HTML 목업(`html-mockup-writer`: Gemini 3.8 Flash) 에이전트 분리(WF-9) · 백엔드 스키마/쿼리 분리(`ARCH-5`) 및 아키텍처 하니스(`test_architecture_harness.py`, `pytest` 36개 통과) 정본 승격 완료 | [decisions (WF-9, ARCH-5)](decisions.md) · [승격 비교 보고서](reports/2026-10-25_draft-to-kb-and-rules-promotion.md) |
| 2026-10-25 | 파스텔 민트(`#8ee3be`) 테마 적용 · `model-hub` 참조 To-Do/캘린더 HTML 목업 및 백엔드/DB/프론트엔드 설계 초안(`drafts/`) 작성 · 프론트엔드 캘린더/백로그/미니스트립 컴포넌트(`frontend/src/components/todos/*`) 실제 이식 · 초안→KB/룰 승격 체계 비교 분석 보고서 작성 | [승격 비교 보고서](reports/2026-10-25_draft-to-kb-and-rules-promotion.md) |
| 2026-10-25 | 3단계 완료 — `shadcn/ui` 7종 컴포넌트(`Button`, `Input`, `Card`, `Badge`, `Table`, `Checkbox`, `Label`) 도입 및 전체 화면 리팩토링, `npm run lint` · `tsc` · `next build` 통과 | [decisions (ARCH-4)](decisions.md) |
| 2026-10-25 | 백엔드 배포 플랫폼 Render 확정(ARCH-3) · 배포 전 `shadcn/ui` 도입 및 기능 점검 확정(ARCH-4) · 도메인 확장자/대행사 시장조사 보고서 작성 | [도메인 시장조사 보고서](reports/2026-10-25_domain-market-research.md) · [decisions](decisions.md) |
| 2026-10-25 | 2단계 완료 — 백엔드 스키마(`due_date: datetime`, `max_length`)·서비스 상한(`MAX_TODOS_PER_USER=500`)·DB 풀 상한·예외 은닉 보강, 프론트엔드 CSP 동적 origin 허용 및 To-Do 완료/삭제 UI 연결, `pytest` 30개 통과 | [점검·아키텍처 보고서](reports/2026-10-25_project-inspection-and-cost-architecture.md) |
| 2026-10-25 | 1단계 완료 — 프로젝트 전체 정적 점검 · `shadcn/ui` 미도입 확인 · Mermaid 시스템 아키텍처 2종 및 과금 폭탄 5대 위험 지점 보고서 작성 · `SLUDemo` 에이전트 워크플로우 마이그레이션 완료 | [워크플로우 이식 보고서](reports/2026-10-25_workflow-migration-from-sludemo.md) |
