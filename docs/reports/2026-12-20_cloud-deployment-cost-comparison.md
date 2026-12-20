# 풀스택 클라우드 배포 비용 · 과금 폭탄 위험 리서치 비교 보고서

2026-12-20 · 상태: **현행** · 관련: [status](../status.md) · [decisions](../decisions.md) · [과금 폭탄 방지 배포 런북](../runbooks/cost-safe-deployment.md) · [render.yaml](../../render.yaml)

## 한 장 요약

`Next.js(Frontend) + FastAPI(Backend) + Supabase(Auth/DB)` 구조에서 **"가장 저렴한 비용"** 과 **"과금 폭탄 원천 차단(지출 상한 강제, CS-1)"** 두 기준을 동시에 놓고 2025~2026년 주요 배포 대안 8종을 실측 조사했다.

- **결론 1 (`$0/월` 완전 무료 · 카드 미등록 기준)**: **현행 분리 배포(Vercel Hobby `$0` + Render Free `$0` + Supabase Free `$0` + Cloudflare Free `$0`)가 여전히 가장 저렴하고 안전하다.** 코드 수정 없이 Git push 자동 배포·HTTPS·아시아 리전(싱가포르/서울)을 쓰고, 초과 시 과금 대신 일시 정지된다.
- **결론 2 (콜드 스타트 제거 · 상시 켜짐 유료 전환 시)**:
  - 운영 관리 부담 0을 원하면 **Vercel Hobby(`$0`) + Render Starter(`$7/월` 정액)** 가 가장 안전하다.
  - 비용을 더 줄이고 싶고 Docker/Linux 직접 관리를 감수할 수 있으면 **AWS Lightsail 서울 정액제(`$5/월` IPv4, 또는 Cloudflare 앞단 + IPv6 전용 `$3.50/월`)** 에 [`docker-compose.prod.yml`](../../docker-compose.prod.yml) 로 프론트+백엔드를 한 대에 통합하는 편이 가장 저렴하다.
- **피해야 할 과금 함정**: **Google Cloud Run**(Hard Cap 부재, 초과 시 무제한 종량제), **Fly.io**(카드 필수, `$5` 초과 시 자동 종량제 전환), **Railway Hobby**(표시 가격 `$5/월`이지만 실제 최소 Hard Limit은 `$10`이고 초과 시 초당 종량제).

```mermaid
flowchart TD
    Q1{"월 예산과 콜드 스타트 허용 여부?"}
    Q1 -->|"$0/월 필수 · 15분 슬립 허용"| A["현행 분리 배포 ($0/월)<br/>Vercel Hobby + Render Free +<br/>Supabase Free + Cloudflare Free"]
    Q1 -->|"상시 켜짐(0초 지연) 필요"| Q2{"서버 OS·HTTPS 직접 관리 가능?"}
    Q2 -->|"아니오 (자동 배포·관리 0)"| B["관리형 최소 정액 ($7/월)<br/>Vercel Hobby($0) + Render Starter($7)"]
    Q2 -->|"예 (Docker Compose 통합)"| C["정액 VPS 1대 ($3.5~5/월)<br/>AWS Lightsail 서울 + Cloudflare Proxy"]
    Q1 -->|"카드 등록·종량제 주의 대상"| D["과금 폭탄 주의<br/>Cloud Run · Fly.io · Railway Hobby($10 최소한도)"]

    style A fill:#1f6f3f,stroke:#3fb950,color:#ffffff
    style B fill:#1f6f3f,stroke:#3fb950,color:#ffffff
    style C fill:#7a5a00,stroke:#d29922,color:#ffffff
    style D fill:#8b1e1e,stroke:#f85149,color:#ffffff
```

---

## 1. 주요 배포 대안 8종 실측 비교표 (2025~2026 기준)

| 배포 구성 | 월 비용 (USD) | 카드 필수 | 초과 시 동작 (과금 폭탄 위험) | 콜드 스타트 / 슬립 | 아시아(한국) 지연 | 코드·운영 부담 |
|---|---|---|---|---|---|---|
| **1. Vercel Hobby + Render Free + Supabase Free (현행)** | **`$0`** | 아니오 | 한도 도달 시 **일시 정지** (과금 `0원`) | Render 15분 유휴 슬립(30~50초), Supabase 7일 미사용 시 Pause | 우수 (Vercel Edge + Render 싱가포르 + Supabase 서울) | **최저** (Git push 자동 배포, `render.yaml` 완료) |
| **2. Vercel Hobby + Koyeb Free** | **`$0`** | **예** (`$29` 사전 승인 홀드) | 무료 1개 인스턴스 고정 | 1시간 유휴 슬립 (복귀 1~5초로 Render보다 빠름) | 불리 (무료 리전 프랑크푸르트·워싱턴 D.C. 한정) | 낮음 (Docker 지원) |
| **3. Vercel Hobby + Google Cloud Run** | **`$0`~종량** | **예** | **Hard Cap 없음** — 무료 200만 요청/1GB Egress 초과 시 **무제한 과금** | 요청 없으면 0으로 축소 (복귀 1~3초) | 우수 (서울 리전 선택 가능) | 중간 (Budget+Pub/Sub+자동중지 스크립트 별도 구축 필요) |
| **4. Vercel 단일 통합 (Next.js + FastAPI 서버리스)** | **`$0`** (Pro 시 `$20+`) | 아니오 (Hobby) | Hobby 일시 정지 / Pro 는 **종량 초과 과금** | 서버리스 함수 콜드 스타트 | 우수 | **높음** (인메모리 `rate_limit.py`·DB 풀·Docker 구조 재작성 필요) |
| **5. Vercel Hobby + Render Starter** | **`$7` 정액** | 예 | 단일 고정 인스턴스(Auto-scale OFF), 단 5GB 대역폭 초과 `$0.15/GB` 주의 | **없음 (24시간 상시)** | 우수 (싱가포르) | **최저** (현행 `render.yaml` 에서 `plan: starter` 한 줄 변경) |
| **6. Railway Hobby (프론트+백엔드 통합)** | **`$5` 기본 + 종량** | 예 | `$5` 초과 시 초당 과금 · **최소 Hard Limit `$10`** (도달 시 전체 셧다운) | **없음 (24시간 상시)** | 싱가포르 지원 | 낮음 (GitHub 연동, 단 24시간 앱은 `$5` 크레딧 빠른 소진) |
| **7. Fly.io (컨테이너)** | **`$0`~`$3.7`+종량** | **예** | 월 `$5` 크레딧 초과 시 **자동 종량제 전환** | auto-stop 설정 시 수 초 | 도쿄/싱가포르 지원 | 중간 (`fly.toml` 관리, 초과 과금 차단 스위치 취약) |
| **8. 단일 VPS 통합 (AWS Lightsail / Hetzner / Oracle Free)** | Lightsail **`$5`** (`$3.5` IPv6) / Hetzner SG **`~$8.5`** / Oracle **`$0`** | 예 | Lightsail·Hetzner **월 정액**(트래픽 1~20TB 포함) / Oracle 무료 | **없음 (24시간 상시)** | Lightsail·Oracle **서울** / Hetzner 싱가포르 | **높음** (Linux 보안 패치·Caddy/Nginx TLS·CI 배포 직접 관리, Oracle 은 용량 부족·유휴 회수 위험) |

---

## 2. 케이스별 상세 분석 (왜 나누어 배포하는 것이 `$0/월` 에서 유리한가)

### 케이스 1: 왜 "프론트(Vercel) + 백엔드(Render) + DB(Supabase)" 분리 배포가 무료 구간 최적인가
- **문제**: 단일 무료 플랫폼 하나에서 Next.js SSR + Python Docker 컨테이너 + 영구 PostgreSQL 을 모두 카드 없이 무료로 돌릴 수 있는 곳은 사실상 없다. Render 무료 PostgreSQL 은 **30일 후 만료·삭제**되고, Vercel Hobby 는 상시 Docker 컨테이너를 지원하지 않는다.
- **해결**: 각 플랫폼이 가장 강하고 영구 무료인 영역만 조합한다 — 프론트엔드/CDN 은 **Vercel Hobby(`$0`, 100GB 전송)**, Docker 백엔드는 **Render Free(`$0`, 싱가포르 512MB)**, Auth/PostgreSQL 은 **Supabase Free(`$0`, 서울 500MB)**, 앞단 DDoS/WAF 는 **Cloudflare Free(`$0`)**.
- **한계**: 트래픽이 없는 개인 앱이므로 Render(15분 슬립)와 Supabase(7일 미사용 Pause)의 유휴 중단이 발생한다.

### 케이스 2: Railway Hobby(`$5/월`) 와 Fly.io(`$5` 크레딧) 의 숨은 과금 함정
- **Railway Hobby**: 월 `$5` 구독료에 `$5` 크레딧이 포함되지만 **상한선이 아니다.** RAM `~$10/GB·월`, CPU `~$20/vCPU·월`, Egress `$0.05/GB` 초당 과금이며, 워크스페이스 Hard Usage Limit 최소 설정값이 **`$10`** 이므로 `$5` 로 지출을 잠글 수 없다.
- **Fly.io**: 소형 256MB VM 1대가 월 `$2.2~3.7` 수준이지만 카드 등록이 필수이고 `$5` 무료 구간을 넘으면 자동으로 종량제 청구로 전환된다.

### 케이스 3: 상시 켜짐(콜드 스타트 0초)이 필요해졌을 때의 최적 업그레이드 경로
- **관리 편의 우선 (`$7/월`)**: [`render.yaml`](../../render.yaml) 의 `plan: free` 만 `starter` 로 바꾸면 끝난다. Vercel Hobby(`$0`) + Supabase Free(`$0`)는 그대로 유지하고, Cloudflare 앞단 캐싱으로 Render 아웃바운드 대역폭(5GB)을 보호한다.
- **월 비용 최저 + 다중 개인 프로젝트 확장 (`$5/월` 또는 `$3.50/월`)**: **AWS Lightsail 서울(`$5/월`: 1 vCPU, 1GB RAM, 40GB SSD, 2TB 전송)** 또는 **IPv6-only(`$3.50/월`) + Cloudflare Proxy(IPv4↔IPv6 자동 브리지)** 한 대에 `docker-compose.prod.yml` 로 Personal Hub 뿐 아니라 다른 개인 프로젝트까지 함께 올려 쓸 수 있다.
- **집에 켜 둔 PC/맥미니가 있을 때 (`$0/월`)**: **Cloudflare Tunnel(무료, 1 Gbps)** 으로 인바운드 포트 개방 없이 도메인을 연결하면 클라우드 비용은 `$0` 이다(단, 가정 전기·네트워크·재부팅 직접 관리).

---

## 3. 확인 못 한 것 및 출처 기준

- 위 요금과 한도는 2025~2026년 각 플랫폼 공식 요금 문서 및 공개 기술 자료 웹 검색 기준이며, 실제 결제/가입 화면에서 프로모션·리전별 세부 조건이 변경될 수 있으므로 유료 플랜 전환 직전에 대시보드 요금 화면을 다시 확인한다.
- Render Free 아웃바운드 대역폭(5GB) 초과 시 무료(카드 미등록) 계정은 일시 중지되지만, 카드를 등록한 유료 워크스페이스에서는 `$0.15/GB` 가 청구될 수 있으므로 Cloudflare Proxy(앞단 방어선, CS-2) 연결을 권장한다.
