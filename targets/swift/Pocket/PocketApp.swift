import SwiftUI

@main
struct PocketApp: App {
    var body: some Scene { WindowGroup { EntryForm() } }
}

private struct Submission {
    let revision: Int
    let key = UUID()
    let text: String

    func send() async -> ResultView {
        var message = URLRequest(url: URL(string: "http://127.0.0.1:18761/entries")!)
        message.httpMethod = "POST"
        message.timeoutInterval = 30
        message.setValue(key.uuidString, forHTTPHeaderField: "Idempotency-Key")
        message.setValue("application/json", forHTTPHeaderField: "Content-Type")
        do {
            message.httpBody = try JSONEncoder().encode(["text": text])
            let (data, response) = try await URLSession.shared.data(for: message)
            switch (response as? HTTPURLResponse)?.statusCode {
            case 422: return .rejected
            case 200:
                let reply = try JSONDecoder().decode([String: Bool].self, from: data)
                if reply == ["accepted": true] { return .accepted(text) }
            default: break
            }
        } catch { return .failed(self) }
        return .failed(self)
    }
}

private enum ResultView {
    case none, pending, rejected, failed(Submission), accepted(String)

    var title: String {
        switch self {
        case .none: return ""
        case .pending: return "Pending"
        case .rejected: return "Validation error"
        case .failed: return "Submission failed"
        case .accepted(let text): return "Confirmed: " + text
        }
    }

    var busy: Bool {
        if case .pending = self { return true }
        return false
    }
}

private struct EntryForm: View {
    @State private var draft = Draft(raw: "")
    @State private var revision = 0
    @State private var result = ResultView.none

    private var editing: Binding<String> {
        Binding(get: { draft.raw }, set: { updated in
            guard !updated.utf8.elementsEqual(draft.raw.utf8) else { return }
            revision += 1
            draft = Draft(raw: updated)
            if !result.busy { result = .none }
        })
    }

    @MainActor private func submit(_ previous: Submission? = nil) {
        guard !result.busy, draft.eligible else { return }
        if let previous {
            guard case .failed(let current) = result,
                  current.key == previous.key, previous.revision == revision else { return }
        }
        let item = previous ?? Submission(revision: revision, text: draft.cleaned)
        result = .pending
        Task {
            async let reply = item.send()
            // Leave the pending presentation in place across a display refresh.
            try? await Task.sleep(for: .milliseconds(50))
            result = await reply
        }
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                Text("POCKET").font(.caption.bold()).tracking(3).foregroundStyle(.teal)
                Text("New entry").font(.largeTitle.bold())
                Text("Use 1–5 Unicode scalars. Spaces at either end are trimmed.")
                    .foregroundStyle(.secondary)
                HStack {
                    Text("Draft").font(.headline)
                    Spacer()
                    Text("\(draft.cleaned.unicodeScalars.count) / 5")
                        .monospacedDigit().foregroundStyle(draft.cleaned.unicodeScalars.count > 5 ? .red : .secondary)
                }
                TextField("", text: editing)
                    .textInputAutocapitalization(.never).autocorrectionDisabled()
                    .accessibilityLabel("Draft").accessibilityIdentifier("draft")
                    .padding().background(.background, in: RoundedRectangle(cornerRadius: 12))
                    .overlay(RoundedRectangle(cornerRadius: 12).stroke(.secondary.opacity(0.5)))
                HStack {
                    Button { submit() } label: { Text("Submit").frame(maxWidth: .infinity) }
                        .buttonStyle(.borderedProminent).disabled(!draft.eligible || result.busy)
                    if case .failed(let item) = result, revision == item.revision {
                        Button("Retry") { submit(item) }.buttonStyle(.bordered)
                    }
                }
                .controlSize(.large).tint(Color(red: 0.08, green: 0.35, blue: 0.29))
                if !result.title.isEmpty {
                    Text(result.title).font(.headline).accessibilityIdentifier("status")
                }
            }
            .padding(.horizontal, 28).padding(.vertical, 46)
        }
        .background(Color(uiColor: .systemGroupedBackground))
    }
}
