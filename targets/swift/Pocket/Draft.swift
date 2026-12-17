struct Draft {
    let raw: String

    var cleaned: String {
        let scalars = raw.unicodeScalars
        guard let first = scalars.firstIndex(where: { $0.value != 32 }),
              let last = scalars.lastIndex(where: { $0.value != 32 }) else { return "" }
        return String(scalars[first...last])
    }

    var eligible: Bool { (1...5).contains(cleaned.unicodeScalars.count) }
}
