# 보고서 — 색인

2026-10-25 · 상태: **현행** · 관련: [docs 색인](../README.md) · [status](../status.md)

점검 · 아키텍처 설계 · 비용/보안 위험 분석 결과를 남기는 곳이다.

- 파일명은 `YYYY-MM-DD_<주제>.md` 형식이고, 둘째 줄에 `YYYY-MM-DD · 상태: **현행** | **승인** | **초안** | **보관** | **폐기(→ 대체 문서)** · 관련: 링크` 머리를 둔다.
- 보고서를 새로 만들면 이 표에 한 줄을 추가한다.
- 나중에 사실이 바뀌면 본문을 지우지 않고 정정 상자를 덧붙인다.

| 날짜 | 문서 | 한 줄 | 상태 |
|---|---|---|---|
| 2026-12-20 | [full-stack-and-agent-audit](2026-12-20_full-stack-and-agent-audit.md) | `model-hub` 기준 백엔드 계층·DB 정합성 · 프론트엔드 컴포넌트·비즈니스 로직 · 작업 에이전트 정의/분배 전수 감사 (백엔드 High 4 · 프론트 High 3 · 에이전트 정비 6건) | 현행 |
| 2026-12-20 | [cloud-deployment-cost-comparison](2026-12-20_cloud-deployment-cost-comparison.md) | 풀스택 배포 대안 8종(Vercel+Render · Koyeb · Cloud Run · Railway · Fly.io · Lightsail · Hetzner · Oracle Free) 최신 요금·과금 폭탄 위험 실측 비교 | 현행 |
| 2026-12-20 | [security-audit-and-model-hub-gap](2026-12-20_security-audit-and-model-hub-gap.md) | 배포 전 보안 전수 점검(High 1 · Medium 7 · Low 7) · `model-hub` 린트/CI/하네스 갭 분석 · `design-md`(`linear.app`) 기반 아토믹 및 디렉토리 구조 진단 | 현행 |
| 2026-10-25 | [design-atoms-and-system-redesign](2026-10-25_design-atoms-and-system-redesign.md) | 기준점(Tone 3 + 진한 그린 `#18865B` · 네이버 부동산 스타일) 기반 디자인 아톰(`Chip`, `SegmentedToggle`, `Button`, `Card`, `Input`) 재설계 및 랜딩 페이지 톤앤매너 통일 | 현행 |
| 2026-10-25 | [pastel-green-5-tones-research](2026-10-25_pastel-green-5-tones-research.md) | 기존 다크 네온 민트 톤의 문제 원인 진단 및 파스텔 그린 웹 UI 톤앤매너 5선(Sage · Matcha · Celadon · Eucalyptus · Neutral Dark Sage) HEX 팔레트 비교 | 현행 |
| 2026-10-25 | [draft-to-kb-and-rules-promotion](2026-10-25_draft-to-kb-and-rules-promotion.md) | To-Do + 캘린더 워크스페이스 초안(HTML 목업·백엔드/DB·프론트엔드 컴포넌트 이식) 및 초안→지식베이스(KB)·룰 승격 체계(ADR · `model-hub` · `Personal Hub`) 비교 분석 | 현행 |
| 2026-10-25 | [domain-market-research](2026-10-25_domain-market-research.md) | 도메인 확장자(`.com` · `.dev` · `.kr`) 및 등록 대행사(Cloudflare · Porkbun · 호스팅케이알 · 가비아) 실측 가격 · 연장 요금 함정 · 보안 비교 | 현행 |
| 2026-10-25 | [workflow-migration-from-sludemo](2026-10-25_workflow-migration-from-sludemo.md) | `SLUDemo` 프로젝트의 에이전트 거버넌스 분석 및 웹·배포 프로젝트 맞춤형 마이그레이션 내역 (가져온 것 vs 제외한 것 비교) | 현행 |
| 2026-10-25 | [project-inspection-and-cost-architecture](2026-10-25_project-inspection-and-cost-architecture.md) | 프로젝트 전체 코드 정적 점검 · `shadcn/ui` 미도입 확인 · Mermaid 시스템 아키텍처 2종 · 도메인 배포 및 과금 폭탄 5대 위험 지점 분석 | 현행 |
