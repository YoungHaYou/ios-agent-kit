import Foundation

public struct Account: Identifiable, Equatable, Sendable {
    public let id: String
    public let name: String
    public var balance: Decimal
    public init(id: String, name: String, balance: Decimal) {
        self.id = id
        self.name = name
        self.balance = balance
    }
}

/// Domain 은 저장 방식을 모른다. Data 층이 이 프로토콜을 구현한다.
public protocol AccountRepository: Sendable {
    func accounts() async throws -> [Account]
    func transfer(from: String, to: String, amount: Decimal) async throws
}

public enum TransferError: Error, Equatable {
    case nonPositiveAmount
    case sameAccount
    case insufficientBalance(available: Decimal)
}

/// 이체 규칙. 화면(Feature)과 저장(Data) 어디에도 두지 않고 Domain 에 둔다.
public struct TransferUseCase: Sendable {
    let repository: any AccountRepository
    public init(repository: any AccountRepository) { self.repository = repository }

    public func validate(from: Account, to: Account, amount: Decimal) throws(TransferError) {
        guard amount > 0 else { throw .nonPositiveAmount }
        guard from.id != to.id else { throw .sameAccount }
        guard from.balance >= amount else { throw .insufficientBalance(available: from.balance) }
    }

    public func execute(from: Account, to: Account, amount: Decimal) async throws {
        try validate(from: from, to: to, amount: amount)
        try await repository.transfer(from: from.id, to: to.id, amount: amount)
    }
}
