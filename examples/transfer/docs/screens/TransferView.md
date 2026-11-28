# TransferView

> 근거 코드: `Features/Transfer/TransferView.swift` · 작성: screen-spec-writer · 검수: pass

## 1. 기능
- 넘겨받은 보내는 계좌(from)에서 받는 계좌(to)로 금액을 입력해 이체한다.
- 보내는 계좌 이름과 잔액, 받는 계좌 이름을 확인한다.
- 이체 규칙 위반이나 실패 시 폼 안에 빨간 문구로 사유를 본다.

## 2. 이동
| 버튼·탭 | 도착 화면 | 근거 |
|---|---|---|
| 보내기 (이체 성공 시) | 이 화면은 이동처를 정하지 않고 `onFinish` 클로저만 호출한다. 도착 화면은 이 화면 코드에 없음(7. 미결) | Features/Transfer/TransferView.swift:37 |

## 3. 화면 문구
| 위치 | 문구 원문 | 근거 |
|---|---|---|
| 내비게이션 타이틀 | 이체 | Features/Transfer/TransferView.swift:30 |
| 첫 행 라벨 | 보내는 계좌의 `name` (고정 문구 아님) | Features/Transfer/TransferView.swift:24 |
| 첫 행 값 | 보내는 계좌 잔액 + "원" (예: `1,000원`, `.number` 포맷) | Features/Transfer/TransferView.swift:24, Features/AmountText.swift:8 |
| 둘째 행 라벨 | 받는 계좌 | Features/Transfer/TransferView.swift:25 |
| 둘째 행 값 | 받는 계좌의 `name` | Features/Transfer/TransferView.swift:25 |
| 금액 입력 placeholder | 금액 | Features/Transfer/TransferView.swift:26 |
| 버튼 | 보내기 | Features/Transfer/TransferView.swift:28 |

## 4. 팝업 · 토스트 · 실패 문구
alert·토스트는 없다. 실패는 폼 안의 빨간 텍스트(`.foregroundStyle(.red)`)로만 표시한다.

| 상황 | 문구 원문 | 이후 동작 | 근거 |
|---|---|---|---|
| 금액이 0 이하 (빈 입력 포함) | 금액을 입력해 주세요 | 화면 유지, 문구 표시 | Features/Transfer/TransferView.swift:34,40 · Domain/Account.swift:32 |
| 보내는 계좌와 받는 계좌의 id 가 같음 | 같은 계좌로는 보낼 수 없어요 | 화면 유지, 문구 표시 | Features/Transfer/TransferView.swift:41 · Domain/Account.swift:33 |
| 보내는 계좌 잔액 < 금액 | 잔액이 부족해요 (보낼 수 있는 금액 \(available.formatted())원) — available 은 보내는 계좌 잔액 | 화면 유지, 문구 표시 | Features/Transfer/TransferView.swift:42 · Domain/Account.swift:34 |
| 그 외 모든 오류 (repository.transfer 의 throw 포함) | 잠시 후 다시 시도해 주세요 | 화면 유지, 문구 표시. 서버 message 는 쓰지 않음 | Features/Transfer/TransferView.swift:44-45 · Domain/Account.swift:39 |

## 5. 예외 처리 규칙
| 상황 | 처리 | 근거 |
|---|---|---|
| 금액 텍스트가 빈 문자열이거나 `Decimal(string:)` 이 nil | 0 으로 간주 → 금액을 입력해 주세요 | Features/Transfer/TransferView.swift:34 |
| 검증 순서 | 금액>0 → 계좌 다름 → 잔액 충분. 먼저 걸린 하나만 표시 | Domain/Account.swift:32-34 |
| 잔액이 금액과 같음 | 허용 (`balance >= amount`) | Domain/Account.swift:34 |
| 성공 | `onFinish()` 호출. 메시지·입력값을 지우지 않음 | Features/Transfer/TransferView.swift:37 |
| 재시도 시 이전 메시지 | 성공해도 실패해도 호출 전에 지우지 않음. 새 실패가 있을 때만 덮어씀 | Features/Transfer/TransferView.swift:33-46 |
| 보내기 버튼 비활성 조건 | 없음 (항상 활성) | Features/Transfer/TransferView.swift:28 |
| 연타 방지 | 없음. 누를 때마다 Task 가 새로 실행됨 | Features/Transfer/TransferView.swift:28 |
| 입력 키보드 | 숫자 패드 | Features/Transfer/TransferView.swift:26 |
| 빈 데이터·nil | from, to 는 non-optional 로 받음. 없을 때의 처리 없음 | Features/Transfer/TransferView.swift:9-10 |

## 6. API
| 시점 | 호출 | 근거 |
|---|---|---|
| 화면 진입 | 없음 | Features/Transfer/TransferView.swift:22-31 |
| 당겨서 새로고침 | 없음 | Features/Transfer/TransferView.swift:22-31 |
| 보내기 탭 | `TransferUseCase.execute(from:to:amount:)` → 검증 후 `AccountRepository.transfer(from: from.id, to: to.id, amount:)` | Features/Transfer/TransferView.swift:36 · Domain/Account.swift:37-39 |

## 7. 미결
- `onFinish` 가 호출된 뒤 어느 화면으로 가는지, 화면을 닫는지는 이 화면에서 알 수 없다. 주입하는 App 쪽 코드가 이 저장소에 없다. 기본값은 빈 클로저다 (Features/Transfer/TransferView.swift:15).
- `AccountRepository` 구현체(Data 층)가 이 저장소에 없어 실제 엔드포인트, 서버 오류 형태, 실패 조건을 확인하지 못했다.
- `Decimal(string:)` 이 "12abc" 같은 숫자와 문자가 섞인 입력이나 소수점 입력을 어떻게 처리하는지 코드에 규칙이 없다. 숫자 패드 외 입력 제한도 없다 (Features/Transfer/TransferView.swift:34).
- 이체 성공 뒤 `from.balance` 가 갱신되는지 알 수 없다. `from` 은 `let` 으로 받는 값이다 (Features/Transfer/TransferView.swift:9).
- 이전 실패 문구가 성공 시나 재입력 시에도 남는 것이 의도인지 알 수 없다 (Features/Transfer/TransferView.swift:27).
- 이체 요청 중 로딩 표시와 버튼 잠금이 없는 것이 의도인지 알 수 없다.
