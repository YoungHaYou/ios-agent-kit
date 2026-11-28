import SwiftUI

/// 금액 표시 공통 컴포넌트. Feature 들은 이 모듈만 보고 같은 모양을 쓴다.
public struct AmountText: View {
    let amount: Decimal
    public init(_ amount: Decimal) { self.amount = amount }
    public var body: some View {
        Text(amount.formatted(.number) + "원").font(.body.monospacedDigit())
    }
}
