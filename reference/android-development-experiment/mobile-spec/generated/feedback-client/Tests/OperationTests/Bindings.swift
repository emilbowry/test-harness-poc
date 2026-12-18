#if LEGACY
import Foundation
@testable import VisarisInspectApplication

struct Trace: Sendable {
    let events: [Event]
    let subject, email, release, build, os: String
}
struct Event: Sendable {
    let action, text: String
    let index: Int
    let photos: [ImportItem]
}
struct ImportItem: Sendable {
    let octets: [Int]
    let padding: Int
    let loadError: Bool
}
struct SuspensionProbe: Sendable {
    let trace: Trace
    let concurrentImport: Bool
}
struct EvidencePhoto: Encodable, Sendable {
    let leading: [Int]
    let length: Int
    static func read(_ data: Data) -> EvidencePhoto {
        let end = data.lastIndex(where: { $0 != 0 }).map { data.index(after: $0) } ?? data.startIndex
        return EvidencePhoto(leading: data[..<end].map(Int.init), length: data.count)
    }
}

private enum InputError: Error { case action, request, missingProbe }

// Map iOS view error strings strictly onto platform-neutral semantic issue
// categories. Any unrecognized string surfaces verbatim under "other:".
private func classifyIssue(_ text: String?) -> String {
    guard let text, !text.isEmpty else { return "none" }
    switch text {
    case "Couldn’t read that screenshot. Please select another image.": return "select-another-image"
    case "Couldn’t load the selected screenshots. Please try again.": return "retry-selection"
    case "Keep your name and title under 200 characters and each description under 10,000.": return "length-limit"
    case "Couldn’t send your feedback. Your report is still here. Check your connection and try again.": return "retry-send"
    default: return "other:\(text)"
    }
}

private func classifyNoticeTopics(_ notice: String) -> [String] {
    var topics: [String] = []
    if notice.localizedCaseInsensitiveContains("resized") { topics.append("resizing") }
    if notice.contains("dev@visaris-inspect.com") { topics.append("destination") }
    if notice.localizedCaseInsensitiveContains("internet connection") { topics.append("connection") }
    return topics
}

private func parseCountLabel(_ label: String) -> (Int, Int) {
    let prefix = "Photos · "
    guard label.hasPrefix(prefix) else { return (-1, -1) }
    let parts = label.dropFirst(prefix.count).components(separatedBy: " of ")
    guard parts.count == 2, let count = Int(parts[0]), let limit = Int(parts[1]) else {
        return (-1, -1)
    }
    return (count, limit)
}

private func parseRemoveNumbers(_ labels: [String]) -> [Int] {
    let prefix = "Remove photo "
    return labels.map { label in
        guard label.hasPrefix(prefix), let number = Int(label.dropFirst(prefix.count)) else {
            return -1
        }
        return number
    }
}

private func collectJSONKeys(_ value: Any, prefix: String = "") -> [String] {
    var found = Set<String>()
    func walk(_ node: Any, _ path: String) {
        if let dict = node as? [String: Any] {
            for (k, v) in dict {
                let next = path.isEmpty ? k : "\(path).\(k)"
                found.insert(next)
                walk(v, next)
            }
        } else if let array = node as? [Any] {
            let next = "\(path)[]"
            for item in array {
                walk(item, next)
            }
        }
    }
    walk(value, prefix)
    return found.sorted()
}

@MainActor
private func play(_ input: Trace, atFirstSuspension: (@MainActor (RecordedFeedbackForm) async -> Void)? = nil) async throws -> RecordedFeedbackForm {
    let runtime = FeedbackRuntime(version: input.release, build: input.build, osName: input.os)
    let form = RecordedFeedbackForm(accountSubject: input.subject, userName: input.email, runtime: runtime)
    if let atFirstSuspension {
        runtime.atSuspension = { [weak form] in
            if let form { await atFirstSuspension(form) }
        }
    }
    for event in input.events {
        switch event.action {
        case "appear": form.appear()
        case "kind": form.kind = event.text
        case "name": form.name = event.text
        case "title": form.title = event.text
        case "details": form.details = event.text
        case "steps": form.steps = event.text
        case "expected": form.expected = event.text
        case "actual": form.actual = event.text
        case "pick":
            let selection = event.photos.map { item in
                FeedbackPickerItem(runtime: runtime,
                                   bytes: Data(item.octets.map(UInt8.init)) + Data(count: item.padding),
                                   throwsOnLoad: item.loadError)
            }
            await form.changed(selection)
        case "remove": form.remove(event.index)
        case "submitReference", "submitRaw":
            runtime.status = event.index
            runtime.response = event.action == "submitReference"
                ? try JSONEncoder().encode(["reference": event.text])
                : Data(event.text.utf8)
            await form.submit()
        case "another": form.another()
        default: throw InputError.action
        }
    }
    return form
}

@MainActor private func values(_ form: RecordedFeedbackForm) -> [String] {
    [form.name, form.title, form.details, form.steps, form.expected, form.actual]
}

struct FormResult: Encodable, Sendable {
    let kind: String
    let values: [String]
    let photos: [EvidencePhoto]
    let choices, common, extra, multiline, noticeTopics: [String]
}

@MainActor func feedbackForm(_ trace: Trace) async throws -> FormResult {
    let form = try await play(trace)
    return FormResult(kind: form.kind, values: values(form), photos: form.photos.map(EvidencePhoto.read),
                      choices: form.kinds, common: form.common, extra: form.bugFields,
                      multiline: form.multilineFields, noticeTopics: classifyNoticeTopics(form.notice))
}

@MainActor func feedbackReady(_ trace: Trace) async throws -> Bool {
    try await play(trace).sendDisabled
}

struct GateResult: Encodable, Sendable {
    let calls: Int
    let issue: String
}
@MainActor func feedbackLength(_ trace: Trace) async throws -> GateResult {
    let form = try await play(trace)
    return GateResult(calls: form.runtime.requests.count, issue: classifyIssue(form.error))
}

struct BusyResult: Sendable, Encodable {
    let editingDisabled, progress: Bool
    let extraCalls: Int
}

@MainActor func feedbackSuspension(_ probe: SuspensionProbe) async throws -> BusyResult {
    var observation: BusyResult?
    _ = try await play(probe.trace) { form in
        let calls = form.runtime.requests.count
        if probe.concurrentImport {
            let competing = FeedbackPickerItem(runtime: form.runtime,
                                               bytes: Data([255, 216, 255, 1]),
                                               throwsOnLoad: false)
            await form.changed([competing])
        }
        let disabled = form.editingDisabled
        let progress = form.progress
        await form.submit()
        observation = BusyResult(editingDisabled: disabled, progress: progress,
                                 extraCalls: form.runtime.requests.count - calls)
    }
    guard let observation else { throw InputError.missingProbe }
    return observation
}

struct PickerResult: Sendable, Encodable {
    let photos: [EvidencePhoto]
    let limits: [Int]
    let issue: String
    let selected: Int
}
@MainActor func feedbackPicker(_ trace: Trace) async throws -> PickerResult {
    let form = try await play(trace)
    return PickerResult(photos: form.photos.map(EvidencePhoto.read), limits: form.runtime.compressionLimits,
                        issue: classifyIssue(form.error), selected: form.selectedPhotos.count)
}

struct CapacityResult: Sendable, Encodable {
    let remaining: Int
    let disabled: Bool
    let shownCount, shownLimit: Int
    let removeNumbers: [Int]
    let removableWithoutPreview: Bool
}
@MainActor func feedbackCapacity(_ trace: Trace) async throws -> CapacityResult {
    let form = try await play(trace)
    let (shownCount, shownLimit) = parseCountLabel(form.countLabel)
    // Normalize SwiftUI PhotosPicker's max(1, 5 - count) parameter quirk in the iOS adapter:
    // a disabled picker offers 0 remaining selectable slots.
    let remaining = form.pickerDisabled ? 0 : form.pickerMaximum
    return CapacityResult(remaining: remaining, disabled: form.pickerDisabled,
                          shownCount: shownCount, shownLimit: shownLimit,
                          removeNumbers: parseRemoveNumbers(form.removeLabels),
                          removableWithoutPreview: form.removeOutsidePreview)
}

struct ClientIdentity: Sendable, Encodable {
    let hasRelease, hasBuild, hasOs, withinClientLimit: Bool
}

struct WireResult: Sendable, Encodable {
    let routes, methods, authorization: [String]
    let fields: [[String]]
    let metadata: [ClientIdentity]
    let keys: [[String]]
    let images: [[EvidencePhoto]]
    let names, formats: [[String]]
}

private struct SentReport: Decodable {
    struct Image: Decodable {
        let name, contentType: String
        let base64: Data
    }
    let kind, name, title, description, steps, expected, actual, client: String
    let photos: [Image]
}

@MainActor func feedbackRequests(_ trace: Trace) async throws -> WireResult {
    let form = try await play(trace)
    let outbound = form.runtime.requests
    let bodies = try outbound.map {
        guard let body = $0.httpBody else { throw InputError.request }
        return body
    }
    let reports = try bodies.map { try JSONDecoder().decode(SentReport.self, from: $0) }
    let keys = try bodies.map {
        let json = try JSONSerialization.jsonObject(with: $0)
        guard json is [String: Any] else { throw InputError.request }
        return collectJSONKeys(json)
    }
    let metadata = reports.map { report in
        ClientIdentity(
            hasRelease: report.client.contains(trace.release),
            hasBuild: report.client.contains(trace.build),
            hasOs: report.client.contains(trace.os),
            withinClientLimit: !report.client.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
                && report.client.utf16.count <= 1000
        )
    }
    return WireResult(routes: outbound.map { $0.url?.absoluteString ?? "" },
                      methods: outbound.map { $0.httpMethod ?? "" },
                      authorization: outbound.map { $0.value(forHTTPHeaderField: "Authorization") ?? "" },
                      fields: reports.map { [$0.kind, $0.name, $0.title, $0.description, $0.steps, $0.expected, $0.actual] },
                      metadata: metadata, keys: keys,
                      images: reports.map { $0.photos.map { EvidencePhoto.read($0.base64) } },
                      names: reports.map { $0.photos.map(\.name) },
                      formats: reports.map { $0.photos.map(\.contentType) })
}

struct ReplyResult: Encodable, Sendable {
    let kind: String
    let values: [String]
    let photos: [EvidencePhoto]
    let issue: String
    let accepted, explainsDelivery, selectable: Bool
    let reference: String
}

@MainActor func feedbackReply(_ trace: Trace) async throws -> ReplyResult {
    let form = try await play(trace)
    return ReplyResult(kind: form.kind, values: values(form), photos: form.photos.map(EvidencePhoto.read),
                       issue: classifyIssue(form.error),
                       accepted: form.successTitle == "Feedback sent",
                       explainsDelivery: form.receiptExplanation == "Your report has been accepted for email delivery.",
                       selectable: form.selection == "enabled",
                       reference: form.reference ?? "")
}

func feedbackPolicy(_ signedIn: Bool) throws -> String {
    let destination = FeedbackPolicyDestination()
    return (signedIn ? destination.supportURL : destination.loginURL) ?? ""
}
#endif
