# status — 지금 어디까지 왔나

2026-12-20 · 상태: **현행** · 관련: [decisions](decisions.md) · [docs 색인](README.md) · [runbooks](runbooks/README.md) · [reports](reports/README.md)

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
    style D fill:#7a5a00,stroke:#d29922,color:#ffffff
```

| 단계 | 상태 | 어디까지 |
|---|---|---|
| 1 프로젝트 점검 · 워크플로우 이식 | **끝**(2026-10-25) | 코드 정적 점검 · Mermaid 아키텍처 및 5대 과금 위험 지점 분석([보고서](reports/2026-10-25_project-inspection-and-cost-architecture.md)) · `SLUDemo` 방식 거버넌스 이식 완료 |
| 2 코드 위험 지점 · 기능 보강 | **끝**(2026-10-25) | `due_date` 타입(`Optional[datetime]`) 일치 · 입력 상한(`max_length`, `MAX_TODOS_PER_USER=500`, CS-3) · DB 커넥션 풀 상한 · 관리자 삭제 예외 은닉 · CSP 동적 허용 · To-Do 완료(`PUT`)/삭제(`DELETE`) 연결 · `pytest` 30개 통과 |
| 3 `shadcn/ui` 도입 · 빌드/린트 점검 | **끝**(2026-10-25) | 프론트엔드 `shadcn/ui` 설정(`components.json`, `lib/utils.ts`, CSS 변수 토큰) 및 7종 부품(`button`, `input`, `card`, `badge`, `table`, `checkbox`, `label`) 전 화면 적용 · `npm run lint` · `tsc --noEmit` · `next build` 통과 |
| 4 Render · Vercel 배포 · 도메인 연결 | **대기 (다음 단계)** | 백엔드 Render 배포 확정(ARCH-3) · 도메인 시장조사 완료([도메인 비교 보고서](reports/2026-10-25_domain-market-research.md)) → 로컬 브라우저 최종 눈 확인 후 배포 및 Cloudflare WAF 연결([런북](runbooks/cost-safe-deployment.md)) |

## 2. 지금 · 다음 · 정할 것

**지금(2026-12-20)**:
- **배포 전 보안 경계 이중 방어(이중 보안 방어, CS-5) · `model-hub` 급 린트/하네스/CI(다층 품질 게이트, WF-10) · `design-md`(`linear.app/DESIGN.md` 구조 규칙) 기반 아토믹 및 디렉토리 재편(아토믹 4층 구조, ARCH-6)** 을 모두 완료했다:
  - **보안 점검 및 보강([점검 보고서](reports/2026-12-20_security-audit-and-model-hub-gap.md))**: 프로덕션 CSP `'unsafe-eval'`·`localhost` 제거 및 `frame-ancestors 'none'`, 프로덕션 CORS 단일 오리진·OpenAPI 비활성·설정 Fail-Fast([`config.py`](../backend/app/core/config.py)), 요청 본문 상한(64KB) + 슬라이딩 윈도우 Rate Limit([`rate_limit.py`](../backend/app/core/rate_limit.py)), 백슬래시 오픈 리다이렉트 차단([`auth-paths.ts`](../frontend/src/lib/auth-paths.ts)), 미사용 Google Calendar OAuth 스코프 제거, 관리자 서버 가드 Fail-Closed([`admin/page.tsx`](../frontend/src/app/admin/page.tsx)), 총 To-Do 행(소프트삭제 포함) 상한 적용.
  - **`model-hub` 급 품질 파이프라인**: [`backend/pyproject.toml`](../backend/pyproject.toml)(`ruff` + `mypy` + `pytest`, 억제 주석 0개), 확장 아키텍처 하네스([`test_architecture_harness.py`](../backend/tests/test_architecture_harness.py), 45 passed), 프론트엔드 `vitest`(7 passed) + [`check-theme-tokens.sh`](../frontend/scripts/check-theme-tokens.sh)(Red-check 포함), [`tools/check_no_env_secrets.sh`](../tools/check_no_env_secrets.sh), [`tools/quality_check.py`](../tools/quality_check.py), [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) 구축 완료.
  - **아토믹 4층 및 파스텔 연두·오각형 UI 리메이크(ARCH-6)**: 파스텔 연두색 Primary(`#9EE07A` + 딥 포레스트 차콜 `#182F13` 대비)와 오각형 브랜드 마크([`BrandMark`](../frontend/src/components/ui/brand-mark.tsx), [`icon.svg`](../frontend/src/app/icon.svg))를 기준으로 `ui/` 아톰 10종과 `molecules/` · `layout/` · `features/{landing,auth,todos,admin}` · `providers/` 전 화면을 리메이크하고, 죽은 레거시 `CalendarView` 와 `ui/` 포함 Raw HEX 하드코딩을 전면 제거했다.

- **Supabase DB 마이그레이션 반영 완료(2026-12-20)**: Supabase Restore 확인 후 `alembic upgrade head` (`2b4f0f7ac9e1` → `8c3e19a4d701`) 적용 완료 (`Todos` 15개 컬럼 및 부분 인덱스 `ix_todos_user_due_live` 실측 확인).

**다음 할 것 (Render · Vercel 실전 배포 및 도메인 · Cloudflare WAF 연결)**:
1. [과금 폭탄 방지 배포 런북](runbooks/cost-safe-deployment.md)에 따라 Render(백엔드 단일 고정 인스턴스, Auto-scaling OFF, 결정 ARCH-3)를 배포한다.
2. Vercel Hobby(프론트엔드, 공개 환경변수 3종만 등록)를 배포하고 Render 백엔드와 연동 검증한다.
3. 도메인 연결 · Cloudflare DNS Proxy(WAF + `/api/*` Rate Limit) · Supabase `Site URL`/`Redirect URLs` 를 갱신해 최종 검증한다.

**지금 정해야 할 것 (사용자 확인 사항)**:
1. **Render · Vercel 배포 진행 방식**: Render/Vercel 대시보드에 바로 GitHub 저장소(`kimyounghwan7/Personal-Hub`)를 연결해 배포할지, 도메인 구매를 먼저 할지 결정한다.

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
