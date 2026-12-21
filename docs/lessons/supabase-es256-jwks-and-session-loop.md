# Supabase ES256 JWKS 불일치와 프론트엔드 401 무한 리다이렉트 루프 교훈

2026-12-21 · 상태: **현행** · 관련: [lessons 색인](README.md) · [decisions (CS-4)](../decisions.md) · [jwks.py](../../backend/app/core/jwks.py) · [security.py](../../backend/app/core/security.py)

로컬 실로그인 점검에서 발견한 치명 인증 장애 2건과, 단순 패치에 숨어 있던 함정 5가지를 기록한다.

## 1. 무엇이 일어났는가

1. **백엔드 `ES256` 무로그 `401` 거절**: 최신 Supabase 프로젝트는 레거시 `HS256` 이 아니라 비대칭 `ES256`(ECC P-256, `/.well-known/jwks.json`)으로 액세스 토큰을 서명한다. 백엔드 [security.py](../../backend/app/core/security.py) 는 `algorithms=["HS256"]` 만 허용하고 `cryptography` 도 설치되어 있지 않아 모든 실제 사용자 토큰이 `InvalidAlgorithmError` → 무로그 `401` 로 거절됐다.
2. **프론트엔드 3중 무한 리다이렉트 루프**: Supabase 브라우저 쿠키는 유효한데 백엔드가 `401` 을 돌려주자, 클라이언트 `401` 처리기가 메모리 세션만 비우고 브라우저 쿠키를 남긴 채 `/auth/login?next=%2Ftodos` 로 이동했고, [auth/login/page.tsx](../../frontend/src/app/auth/login/page.tsx) 의 `getServerUser()` 가 쿠키를 보고 다시 `/todos` 로 튕겨 초당 수십 회의 무한 요청 루프가 발생했다.

## 2. 단순 패치로 놓치기 쉬운 5가지 함정과 구조적 해법

```mermaid
flowchart LR
    T["Bearer JWT"] --> H["alg / kid 엄격 파싱"]
    H -->|"ES256 / RS256"| K["JwksKeyStore<br/>(TTL 3600s · 전역 쿨다운 60s)"]
    H -->|"HS256 (유효 시크릿만)"| S["Legacy HS256 검증"]
    K -->|"초기 통신 장애"| E503["503 반환<br/>(프론트 쿠키 유지)"]
    K -->|"키 불일치 · 서명 실패"| E401["401 반환<br/>(signOut local 쿠키 삭제)"]
    style K fill:#1f6f3f,stroke:#3fb950,color:#ffffff
    style E503 fill:#7a5a00,stroke:#d29922,color:#ffffff
    style E401 fill:#8b1e1e,stroke:#f85149,color:#ffffff
```

1. **기본 `PyJWKClient` 의 위조 `kid` 캐시 무력화 DoS**: `PyJWT 2.8.0` 의 기본 `PyJWKClient.get_signing_key` 는 모르는 `kid` 마다 무조건 `refresh=True`(타임아웃 30초)로 외부 HTTP 를 호출하고, 통신 실패 시 기존 정상 캐시마저 `None` 으로 지워 외부 Auth 호출 금지 결정(CS-4)을 깬다. → [jwks.py](../../backend/app/core/jwks.py) 에 URL별 `_last_attempt_at` 60초 전역 쿨다운(콜드스타트 장애 · 빈 키셋 `{"keys": []}` · TTL 만료 후 장애 전 경로 적용)과 Last-Known-Good 보존을 구현했다.
2. **플레이스홀더 `HS256` 위조 취약점**: 로컬 `.env` 의 공개 플레이스홀더로 `HS256` 검증이 열려 있으면 위조 토큰이 통과한다. → [config.py](../../backend/app/core/config.py) 에 `has_valid_hs256_secret` 을 두어 비플레이스홀더 유효 비밀키일 때만 `HS256` 을 열고, 빈 문자열(`""`)은 프로덕션 JWKS 전용 모드로 허용했다.
3. **`401` vs `503` 분리**: 콜드 스타트 JWKS 네트워크 장애를 `401` 로 내리면 프론트엔드가 정상 사용자 쿠키를 삭제한다. → JWKS 미확보 통신 장애는 `503` 으로 분리해 쿠키를 보존한다.
4. **프론트엔드 3중 루프 및 지연 `401` 세션 경합**: `?reason=session_expired` 만 붙여도 [LoginView.tsx](../../frontend/src/features/auth/LoginView.tsx) 가 `status === 'authenticated'` 만 보고 재바운스하거나, 재로그인 직후 도착한 구 토큰의 `401` 이 새 세션을 지울 수 있다. → [supabase.ts](../../frontend/src/lib/supabase.ts) `signOutLocalSession` · `sessionEpoch` 세대 번호 · [api.ts](../../frontend/src/lib/api.ts) 실패 토큰 대조 `clearCachedSession(failedToken)` · [AuthProvider.tsx](../../frontend/src/providers/AuthProvider.tsx) `profileRequestSeqRef` · `LoginView` 의 `expiredPurgeReady` 및 `profileStatus === 'ready'` 조건으로 닫았다.
5. **실배포 전 로컬 실로그인 검증 필수**: 정적 테스트가 `HS256` 모의 토큰만 쓰면 실제 IdP 의 비대칭 키 전환을 놓친다. 인증 경계 변경 후에는 반드시 `ALLOW_SUPABASE_AUTH_FALLBACK=false` 조건에서 실제 IdP 토큰으로 종단 로그인을 확인한다.
