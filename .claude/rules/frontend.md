---
paths:
  - "frontend/**"
---

# Frontend 작업 규칙 (Next.js App Router · Supabase SSR)

1. **아토믹 4층 및 디렉토리 구조 (`ARCH-6`)**:
   - `frontend/src/app/` 아래의 서버 컴포넌트(`page.tsx`)는 초기 세션/권한 확인(`getServerUser`, `getServerProfile`) 및 리다이렉트만 담당하며 도메인 UI는 `features/` 로 위임한다.
   - 컴포넌트는 `components/ui/`(Atoms) → `components/molecules/`(재사용 Molecules) → `components/layout/`(앱 셸) → `features/{landing,auth,todos,admin}/`(Organisms 및 도메인 훅) → `providers/`(전역 컨텍스트)로 계층을 분리한다.
   - 백엔드 API 호출은 반드시 `frontend/src/lib/api.ts` 의 공용 Axios 인스턴스를 통해 수행한다.
2. **인증 및 세션 일관성**:
   - 쿠키 존재 여부만으로 권한을 판단하지 않는다. 서버에서는 `supabase.auth.getUser()` 및 백엔드 `/auth/profile-sync` 응답을 확인하고, 관리자 서버 가드는 검증 실패 시 Fail-Closed(`AdminUnavailableNotice`)로 차단한다(`CS-5`).
   - 미승인 계정(`403 Waiting for admin approval`), 인증 만료(`401`), 네트워크/서버 오류 상태를 화면에서 명확히 구분해 안내한다.
3. **보안 헤더 및 CSP 정합성 (`CS-5`)**:
   - `frontend/next.config.mjs` 와 `frontend/src/middleware.ts` 의 보안 헤더가 서로 충돌하지 않게 유지하며, 프로덕션 CSP 에서 `'unsafe-eval'` 과 `localhost` 를 허용하지 않는다.
   - 배포 환경에서 `NEXT_PUBLIC_API_URL` 도메인으로의 요청이 CSP `connect-src` 에 막히지 않도록 관리한다.
4. **UI 디자인 톤앤매너 (`ARCH-5` · `ARCH-6`) 및 검증 (`WF-10`)**:
   - **파스텔 연두색 Primary(`#9EE07A` + 딥 포레스트 차콜 `#182F13`) + 오각형(`BrandMark`) 브랜드 아이덴티티 + `linear.app/DESIGN.md` 구조 규칙**:
     - 바탕(Canvas)은 1% 스톤 화이트(`bg-background`, `#F7F9F5`), 카드/도킹 패널은 순백(`bg-card`, `#FFFFFF`), 구분선은 뉴트럴 헤어라인(`border-border`, `#E2E7DF`), Primary 버튼/활성 탭은 파스텔 연두(`bg-primary text-primary-foreground`, `#9EE07A` 위 `#182F13` 10.7:1 대비), 캘린더 막대/칩 틴트는 `bg-secondary border-secondary-border text-secondary-foreground` (`#EAF8E1` / `#BEE9A6` / `#25531D`) 등 **`globals.css` 시맨틱 토큰만** 사용한다(`ui/` 포함 전 컴포넌트 Raw HEX 유틸리티 금지).
     - `linear.app/DESIGN.md` 구조 규칙을 따라 4px 배수 간격, `font-semibold`(600)/`font-normal`(400) 타이포 위계, 단일 강조색 절제 원칙을 유지한다.
     - 완료된 항목은 `✓` + 저채도 취소선(`text-muted-foreground line-through`), 기한 지남(`due < today` & 미완료) 항목은 선명한 로즈 레드(`bg-destructive-soft text-destructive`)로 강조한다.
   - 프론트엔드 수정 후에는 `cd frontend && npm run verify` (`next lint --max-warnings=0`, `tsc --noEmit`, `check-theme-tokens.sh`, `vitest run`)를 실행해 오류와 경고가 없는지 확인한다.
