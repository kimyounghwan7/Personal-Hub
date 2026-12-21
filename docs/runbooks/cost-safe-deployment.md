# 과금 폭탄 방지 배포 및 도메인 연결 절차

2026-12-21 · 상태: **현행** · 관련: [runbooks 색인](README.md) · [과금 폭탄 위험 교훈](../lessons/cloud-billing-shock-points.md) · [점검 및 아키텍처 보고서](../reports/2026-10-25_project-inspection-and-cost-architecture.md) · [render.yaml](../../render.yaml)

웹서버를 실제 도메인에 연결해 배포하면서 **무제한 종량제 과금 폭탄을 원천 차단(Hard Cap, 결정 CS-1 · CS-2)** 하는 단계별 절차다.

## 1. 전체 배포 방어선 구조

```mermaid
flowchart TB
    User["사용자 / 외부 봇"] --> CF["1단계: Cloudflare DNS & WAF (무료)<br/>DDoS 차단 · /api/* Rate Limit"]
    CF -->|"https://내도메인.com"| Vercel["2단계: Vercel Hobby (무료)<br/>신용카드 미등록 · 한도 초과 시 자동 일시 정지"]
    CF -->|"https://api.내도메인.com"| Backend["3단계: Render / Fly.io 고정 인스턴스<br/>Auto-scale OFF (최대 1개 고정)"]
    Backend -->|"Session Pooler :6543"| Supabase["4단계: Supabase Free (또는 Pro + Spend Cap ON)<br/>초과 과금 원천 차단"]
```

## 2. 플랫폼별 안전 설정 체크리스트

### 2.1. Supabase (Database & Auth)
1. **Free 티어 유지** 또는 Pro 업그레이드 시 **Project Settings > Billing > Spend Cap(지출 한도) 활성화** 여부를 가장 먼저 확인한다.
2. **Authentication > URL Configuration**:
   - `Site URL`: `https://내도메인.com`
   - `Redirect URLs`: `https://내도메인.com/**`, `http://localhost:3000/**` 추가.
3. 가입 승인제(결정 ARCH-1)가 동작하므로, 외부인이 임의 가입하더라도 관리자(`ADMIN_EMAIL`)가 승인하기 전까지는 `Todos` 테이블 쓰기 API(`POST /api/v1/todos/`)가 `403 Forbidden` 으로 차단된다.

### 2.2. Backend 호스팅 (Render — Blueprint `render.yaml` 사용, 결정 ARCH-3)
1. 저장소 루트의 [`render.yaml`](../../render.yaml) 을 사용하면 `runtime: docker`, `plan: free`(단일 고정 인스턴스, Auto-scaling 비활성, 결정 CS-1), `region: singapore`, `rootDir: backend`, `dockerfilePath: ./Dockerfile`(`prod` 스테이지), `healthCheckPath: /`, `autoDeployTrigger: checksPass`(GitHub Actions CI 통과 후에만 자동 배포) 와 안전 기본값(`ENVIRONMENT=production`, `ALLOW_SUPABASE_AUTH_FALLBACK=false`, `MAX_REQUEST_BODY_BYTES=65536`, `RATE_LIMIT_REQUESTS_PER_MINUTE=120`)이 자동 적용된다.
2. Render 대시보드에서 **New + > Blueprint** 를 선택하고 GitHub 저장소(`kimyounghwan7/Personal-Hub`, `main` 브랜치)를 연결한 뒤, `sync: false` 로 표시된 6개 환경변수만 입력한다(비밀키는 절대 프론트엔드에 넣지 않는다):
   - `SUPABASE_URL`: 로컬 `.env` 의 `SUPABASE_URL`
   - `SUPABASE_KEY`: 로컬 `.env` 의 `SUPABASE_KEY` (`service_role` 비밀키)
   - `SUPABASE_JWT_SECRET`: 레거시 `HS256` 을 함께 쓸 때는 32자 이상 실제 Legacy JWT Secret 을 넣고, 최신 Supabase `ES256` JWKS 전용 모드로 운영할 때는 빈 문자열(`""`)로 둔다(플레이스홀더나 32자 미만 값은 기동 차단, 결정 CS-4 · CS-5)
   - `DATABASE_URL`: 로컬 `.env` 의 Supabase Pooler `DATABASE_URL`
   - `ADMIN_EMAIL`: 관리자 이메일
   - `FRONTEND_URL`: 초기에는 임시 값(예: `https://personal-hub.vercel.app`)을 두고, Vercel 배포 URL 이 확정된 직후 정확한 주소(끝 `/` 제외)로 갱신한다.
3. Blueprint 생성(`Apply`)을 실행하면 Render 가 `personal-hub-api` 라는 Web Service 를 자동 생성한다. 이후 `FRONTEND_URL` 이나 비밀키를 수정할 때는 `Blueprints` 화면이 아니라 자동 생성된 **`personal-hub-api` 서비스 > 좌측 `Environment` > `Edit` > `Save and deploy`** 에서 갱신하고, **`Settings > Build & Deploy > Auto-Deploy`** 가 `After CI Checks Pass` 로 활성화되어 있는지 확인한다.

### 2.3. Frontend 호스팅 (Vercel Hobby)
1. Vercel 대시보드에서 **Add New... > Project** 로 GitHub 저장소(`kimyounghwan7/Personal-Hub`)를 가져오고, **Root Directory** 를 `frontend` 로 지정한다.
2. **Hobby(무료) 플랜**을 유지한다(한도 초과 시 과금 대신 일시 정지됨, 결정 CS-1).
3. **Environment Variables** 에 공개 가능한 3개만 등록한다(`SUPABASE_KEY` 나 `DATABASE_URL` 은 절대 넣지 않는다):
   - `NEXT_PUBLIC_SUPABASE_URL`: 로컬 `.env` 의 `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`: 로컬 `.env` 의 `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `NEXT_PUBLIC_API_URL`: 2.2 단계에서 발급된 Render 서비스 URL (예: `https://personal-hub-api.onrender.com`, 끝 `/` 제외)
4. 배포 완료 후 발급된 Vercel URL(`https://<프로젝트명>.vercel.app`)을 아래 두 곳에 반영한다:
   - Render `personal-hub-api` > Environment > `FRONTEND_URL` 갱신 후 재배포
   - Supabase > Authentication > URL Configuration > `Site URL` 및 `Redirect URLs`(`https://<프로젝트명>.vercel.app/**`) 추가

### 2.4. 도메인 구매 및 Cloudflare 앞단 방어선 연결 (결정 CS-2)
1. 도메인 등록기관(Cloudflare Registrar, 가비아, Namecheap 등)에서 도메인을 구매한다.
2. Cloudflare(무료 플랜)에 사이트를 추가하고 도메인의 네임서버(NS)를 Cloudflare 네임서버로 변경한다.
3. **DNS 레코드 설정**:
   - `@` (루트) 및 `www`: Vercel 안내 레코드 연결
   - `api`: 백엔드 호스팅 주소로 CNAME 연결 (Cloudflare Proxy 켜기)
4. **Cloudflare Security > WAF > Rate limiting rules** (무료 규칙 1개 제공):
   - 조건: URI Path starts with `/api/` (또는 호스트네임 `api.내도메인.com`)
   - 제한: 동일 IP 기준 10초당 과도한 요청 발생 시 Block 처리.
