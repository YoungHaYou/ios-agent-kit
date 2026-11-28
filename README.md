# ios-agent-kit

[![CI](https://github.com/YoungHaYou/ios-agent-kit/actions/workflows/ci.yml/badge.svg)](https://github.com/YoungHaYou/ios-agent-kit/actions/workflows/ci.yml)
![Claude Code plugin](https://img.shields.io/badge/Claude_Code-plugin-D97757?logo=anthropic&logoColor=white)
![iOS](https://img.shields.io/badge/iOS-Swift%20%C2%B7%20SwiftUI-0D96F6)

**iOS 팀을 위한 Claude Code 에이전트 모음.**
기획서가 없거나 낡은 프로젝트에서, 지금 코드가 실제로 하는 일을 화면 명세로 뽑고, 그 명세를 별도 에이전트가 코드와 한 줄씩 대조합니다.

```
/ios-agent-kit:screen-spec Features/Transfer/TransferView.swift
```

```
TransferView 화면 명세를 만들었고, 별도 검수가 첫 회에 수정 없이 pass 를 줬습니다.
- 명세 경로: docs/screens/TransferView.md
- 행 수: 표 행 기준 24개
- 미결: 6건 (onFinish 뒤 이동처, 로딩·버튼 잠금이 없는 것이 의도인지 …)
- 검수 결과: pass, 남은 issues 0건
```

↑ 실제 실행 결과입니다. 만들어진 명세 원본: [`examples/transfer/docs/screens/TransferView.md`](examples/transfer/docs/screens/TransferView.md)

## 무엇이 들어 있나

| | 이름 | 하는 일 |
|---|---|---|
| 커맨드 | `/screen-spec <파일>` | 작성 → 독립 검수 → 한 번만 고치기 → 결과 보고 |
| 커맨드 | `/concurrency-review [기준 브랜치]` | 변경된 Swift 코드의 동시성 문제를 실패 시나리오와 함께 |
| 에이전트 | `screen-spec-writer` | 화면 코드에서 7개 섹션 명세(기능·이동·문구·팝업·예외·API·미결). 모든 행에 `파일:줄` |
| 에이전트 | `spec-checker` | 명세를 코드와 대조. 근거가 틀린 줄·원문과 다른 문구·빠진 분기·추측을 찾음. **쓰기 권한 없음** |
| 에이전트 | `platform-diff` | 같은 화면의 iOS(Swift)·Android(Kotlin) 코드를 명세 기준으로 비교해 다르게 동작하는 곳을 표로 |
| 에이전트 | `concurrency-reviewer` | 취소되지 않는 Task, actor 재진입, `@MainActor` 누락, `@unchecked Sendable` 우회, 응답 순서 가정, continuation 누수 |

## 설치

Claude Code 에서:

```
/plugin marketplace add YoungHaYou/ios-agent-kit
/plugin install ios-agent-kit@younghayou
```

또는 저장소를 받아 한 세션에서만 써 보기:

```bash
git clone https://github.com/YoungHaYou/ios-agent-kit
claude --plugin-dir ./ios-agent-kit
```

## 왜 이렇게 만들었나

여러 단계를 에이전트에게 맡기는 자동화를 직접 운영하면서 정리한 원칙입니다.

**1. 작성자와 검수자를 나누고, 검수자는 고치지 못하게 한다.**
같은 에이전트가 쓰고 검토하면 자기 글을 통과시킵니다. `spec-checker` 는 Write·Edit 권한이 없고, 작성 쪽 대화 맥락도 넘겨받지 않습니다. 이 규칙은 CI 가 검사합니다([`validate.mjs`](scripts/validate.mjs)): 검수 담당에 쓰기 권한을 주면 빌드가 실패합니다.

**2. 근거 없는 줄은 쓰지 않는다. 모르면 "미결" 로.**
에이전트는 그럴듯하게 채워 넣습니다. 모든 행에 `파일:줄` 을 요구하고, 근거를 못 찾은 것은 7. 미결로 보내게 했습니다. 위 예시에서도 "로딩·버튼 잠금이 없는 것이 의도인지" 같은 질문이 미결로 남았습니다. 명세에서 가장 쓸모 있는 부분입니다.

**3. 되돌림은 한 번만.**
검수가 `fix` 를 주면 작성자가 한 번 고치고 다시 검수합니다. 그래도 `fix` 면 멈추고 남은 지적을 미결에 붙입니다. 같은 문제로 끝없이 오가는 것을 막습니다.

**4. 에이전트 사이의 약속은 JSON 한 줄.**
각 에이전트는 마지막 줄에 정해진 형식의 JSON 을 냅니다([`schemas/`](schemas)). 커맨드는 그 줄만 읽습니다. 에이전트 문서 안의 출력 예시가 스키마와 어긋나면 CI 가 잡습니다.

**5. 도구는 필요한 만큼만.**
모든 에이전트가 `tools` 를 명시합니다. 명시하지 않으면 전부 허용되기 때문입니다.

## 실제로 돌려 보고 고친 것

처음 실행에서 작성 에이전트에 Edit 권한이 없어 검수 지적을 고치지 못했고, 대신 메인 세션이 명세 문장을 손댔습니다. 그러면 "검수 통과" 가 실제 명세와 어긋날 수 있습니다. 그래서:

- 작성 에이전트에 Edit 를 주되, **지적받은 곳만** 고치게 했습니다.
- 커맨드는 명세 머리의 `검수:` 판정 한 칸만 바꾸고 **내용은 고치지 못하게** 했습니다.

수정한 판으로 다시 돌린 결과가 위 예시입니다.

## 화면 명세 형식

[`templates/screen-spec.md`](templates/screen-spec.md)

| 섹션 | 내용 |
|---|---|
| 1. 기능 | 이 화면에서 할 수 있는 것 |
| 2. 이동 | 버튼·탭별 도착 화면 |
| 3. 화면 문구 | 고정 텍스트 원문 |
| 4. 팝업·토스트·실패 문구 | 원문과 이후 동작 |
| 5. 예외 처리 | 빈 데이터, 비활성 조건, 연타 방지, 권한 거부, 서버 message 우선 여부 |
| 6. API | 시점별 호출 |
| 7. 미결 | 코드만으로 의도를 알 수 없는 동작 |

iOS 와 Android 가 같은 동작을 하도록 맞출 때 기준 문서로 씁니다. 두 OS 를 비교하는 것은 `platform-diff` 에이전트가 합니다.

## 개발

```bash
node scripts/validate.mjs     # 구조·설계 규칙 검사
node --test scripts/validate.test.mjs   # 검사기 테스트 6개
```

## License

MIT
