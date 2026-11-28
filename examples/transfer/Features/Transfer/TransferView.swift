import SwiftUI
import Domain
import DesignSystem

/// 이체 화면. 계좌 목록 화면(FeatureAccount)을 직접 부르지 않는다.
/// 다른 화면으로 가야 하면 App 이 넘겨 준 클로저로 요청한다.
public struct TransferView: View {
    let useCase: TransferUseCase
    let from: Account
    let to: Account
    let onFinish: () -> Void
    @State private var amountText = ""
    @State private var message: String?

    public init(useCase: TransferUseCase, from: Account, to: Account, onFinish: @escaping () -> Void = {}) {
        self.useCase = useCase
        self.from = from
        self.to = to
        self.onFinish = onFinish
    }

    public var body: some View {
        Form {
            LabeledContent(from.name) { AmountText(from.balance) }
            LabeledContent("받는 계좌", value: to.name)
            TextField("금액", text: $amountText).keyboardType(.numberPad)
            if let message { Text(message).foregroundStyle(.red) }
            Button("보내기") { Task { await submit() } }
        }
        .navigationTitle("이체")
    }

    private func submit() async {
        let amount = Decimal(string: amountText) ?? 0
        do {
            try await useCase.execute(from: from, to: to, amount: amount)
            onFinish()
        } catch let error as TransferError {
            message = switch error {
            case .nonPositiveAmount: "금액을 입력해 주세요"
            case .sameAccount: "같은 계좌로는 보낼 수 없어요"
            case .insufficientBalance(let available): "잔액이 부족해요 (보낼 수 있는 금액 \(available.formatted())원)"
            }
        } catch {
            message = "잠시 후 다시 시도해 주세요"
        }
    }
}
