# Snowhush Friends 0.15.1-friends.4

Noncommercial community fork of https://github.com/mbezruchko/Snowhush
Source and releases: https://github.com/taeng0204/Snowhush

## 설치 / Install

- macOS 14 이상, Apple Silicon과 Intel 공용 / macOS 14+, universal arm64 + x86_64
- 원본 Snowhush를 먼저 완전히 종료하세요. 두 앱을 동시에 실행하지 마세요.
- **ZIP을 풀고 Snowhush Friends.app을 Applications에 복사하세요.**
- DMG가 제공되는 환경에서는 DMG를 열고 앱을 Applications로 드래그해도 됩니다.
- 수정본은 별도 앱 ID를 사용하므로 원본 설정을 변경하지 않습니다.
- 이 앱은 ad-hoc 서명된 커뮤니티 빌드이며 Apple 공증을 받지 않았습니다. macOS가 실행을 차단하면, 다운로드 출처와 SHA-256을 확인한 다음 **시스템 설정 → 개인정보 보호 및 보안 → 그래도 열기**를 사용하세요. 보안 기능을 전체 해제할 필요는 없습니다.
- Quit the original Snowhush first; do not run both versions at once. Drag the app to Applications. This community build is ad-hoc signed, not Apple-notarized. If blocked, verify the source/checksum and use System Settings → Privacy & Security → Open Anyway. Do not disable Gatekeeper globally.

## 친구와 눈싸움 / Play with a friend

1. 두 사람 모두 Snowhush Friends를 실행하세요.
2. Settings → Deep Interaction을 켜세요.
3. 한 사람이 Snowball Fight → Invite Friends로 링크를 공유하세요.
4. 친구는 링크를 복사하고 수정본 메뉴의 Join from Clipboard를 선택하세요. 원본도 설치되어 있다면 링크를 직접 여는 대신 이 방법을 권장합니다.
5. 배경화면에 보이는 상대 눈사람을 ⌘ Command + 클릭해서 맞히세요.
6. 멀티플레이 상대는 macOS 주 디스플레이에 표시됩니다. 빈 보조 모니터가 아니라 주 디스플레이를 확인하세요.

Both players should run this build. Enable Deep Interaction, invite a friend, then join from the clipboard in Snowhush Friends. Command-click a snowman on the main display. Joining a room alone does not mean a peer has connected; check that the other player appears in the menu.

## friends.4 변경 사항

- 실제 로컬 진단 기록에서 `Cua Driver`의 화면 전체 투명 보조 창이 눈덩이의 유일한 충돌 영역으로 잡힌 것을 확인
- `Cua Driver`만 알려진 비콘텐츠 보조 창으로 제외. 일반 앱 창과 Dock의 가림·충돌은 유지하며 전체 화면 창을 일괄 무시하지 않음
- 가림 목록, 전체 화면 판정, 바탕화면 히트 테스트에 같은 제외 정책 사용
- 기록된 실제 좌표로 이전 조기 파괴와 수정 후 착지를 CPU 테스트로 재현. 새 실행파일의 사용자 화면 재시험은 별도 필요
- 보조 앱이나 시스템 설정을 종료·변경하지 않음

## friends.3 변경 사항

- 눈덩이가 화면 아래에서 출발해 Dock에 조기 충돌하는 코드 경로를 CPU 테스트로 재현하고 수정
- 출발점에 Dock이 있으면 공의 반지름과 여유 공간만큼 Dock 위에서 출발. 일반 창 충돌 판정은 유지
- Dock이 없거나 숨겨졌거나 출발점과 떨어져 있으면 기존 궤적 유지
- 로컬 진단 기록: `~/Library/Logs/SnowhushFriends/snowball.log`. 클릭 승인/거부, 출발점, 충돌 위치, 창 소유 앱과 영역만 기록. 창 제목·스크린샷·친구 이름·방 ID는 저장하거나 전송하지 않음. 두 파일 합계 약 512KB로 순환
- 실제 사용자 GUI에서 원인을 확정한 것은 아님. 이 실행 환경은 WindowServer·프로세스 조회가 차단되어 현재 Dock/창 위치를 읽지 못함

## friends.2 변경 사항

- 화면 아래 대체 눈사람을 논리 좌표 기준 최소 96pt, 최대 128pt로 확대
- 대체 눈사람을 향한 눈덩이에도 배경 앞 표시를 적용하여 배경 깊이 분석에 가려지지 않도록 수정
- 실제 바탕화면 입력 패널에서 받은 Command-click은 오래된 창 가림 목록으로 취소하지 않도록 분리. 다른 앱의 클릭은 기존 가림 검사 유지
- 메인 모니터의 실제 증상을 재현해 확인한 것은 아니며, 코드에서 확인한 불일치와 취약한 경로를 보완한 버전

## 수정 범위 / Scope

배경화면 파일/깊이 분석/지형/깊이 텍스처가 준비되지 않아도 화면 아래 평면에 눈사람이 표시되도록 대체 경로를 추가합니다. 분석이 성공하면 기존 배경 지형을 사용합니다. 네트워크 프로토콜은 변경하지 않습니다. 원본 자동 업데이트는 비활성화합니다.

Adds a screen-bottom fallback independent of wallpaper scene/depth availability, while retaining normal scene terrain when available. Room protocol is unchanged. Upstream automatic/manual updates are disabled for this fork so they cannot overwrite it.

## 검증 한계 / Verification limits

빌드/회귀 테스트 통과는 실제 두 Mac 사이의 눈사람 표시와 네트워크 연결 성공을 보장하지 않습니다. 실제 친구 간 연결은 별도 검증이 필요합니다.

Automated checks and a successful build are not a substitute for a live two-Mac multiplayer test. A verified fix for every upstream issue is not claimed.

## Build

Requires Xcode command-line tools, Rust, and both Apple Rust targets:

```sh
rustup target add aarch64-apple-darwin x86_64-apple-darwin
zsh scripts/package-friends.sh
```

For an already-sandboxed runner that cannot start a nested SwiftPM sandbox, use `SWIFTPM_DISABLE_SANDBOX=1 zsh scripts/package-friends.sh`. This does not disable the enclosing OS runner sandbox.

## License

Required Notice: Copyright 2026 Mykhailo Bezruchko (https://github.com/mbezruchko/Snowhush)

PolyForm Noncommercial 1.0.0. Keep LICENSE and this required notice when sharing. Upstream notices and third-party model licenses remain bundled. This is an unofficial fork, not an upstream release.
