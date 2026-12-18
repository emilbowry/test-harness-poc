"""Expose the pinned pane's pure filters in the disposable SwiftPM snapshot."""
from pathlib import Path
import re
import sys


def extract(source, pattern):
    matches = re.findall(pattern, source, re.S)
    if len(matches) != 1:
        raise ValueError(f"Unexpected history pane structure for {pattern}")
    return matches[0]


worker = Path(sys.argv[1]) / "mobile/ios/VisarisInspect/Application/Sources/VisarisInspectApplication/Worker"
pane = worker / "WorkHistory/WorkHistoryPane.swift"
source = pane.read_text()
defaults = extract(source, r"(    @State private var query = .*?)    @State private var selectedRowID:")
kernel = extract(source, r"(    private enum Availability:.*?)    var body: some View")
# Keep the availability enum, initial values, menu, matching and sections
# verbatim except for SwiftUI storage wrappers and Swift visibility.
fields = defaults.replace("@State private ", "") + kernel.replace("private ", "")
completed = extract(source, r"let completed = (sections\.completed\.filter[^\n]+)")
closed = extract(source, r"let closed = (sections\.completed\.filter[^\n]+)")
progress = extract(source, r'if (availability != .*?) \{\n            Section\("In-Progress"\)')
show_completed = extract(source, r'if (availability == [^\n]+) \{\n            Section\("Completed"\)')
show_closed = extract(source, r'if ([^\n]+) \{\n            Section\("Closed"\)')
with pane.with_name("FrozenHistoryFilters.swift").open("x") as target:
    target.write(f"""import Foundation
struct FrozenHistoryFilters {{
    var presentation: WorkHistoryPresentation
{fields}
    var completed: [WorkHistoryRow] {{ {completed} }}
    var closed: [WorkHistoryRow] {{ {closed} }}
    var emptyProgress: Bool {{ {progress} }}
    var showCompleted: Bool {{ {show_completed} }}
    var showClosed: Bool {{ {show_closed} }}
}}
""")

# Compile the original menu branches, captured callbacks and Alert expression
# against passive button descriptors. No callbacks are fired by construction.
screen = pane.with_name("WorkHistoryScreen.swift").read_text()
cleanup = extract(source, r"(    private enum Cleanup:.*?)    private enum Availability").replace("private ", "")
full_swipe = extract(source, r"\.swipeActions\(edge: \.trailing, allowsFullSwipe: (\w+)\)")
buttons = extract(source, r"\.swipeActions\([^\n]*\) \{\n(.*?)\n        \}\n    \}\n\n    private func issueRow")
buttons = buttons.replace("SwiftUI.Button", "button").replace("SwiftUI.Label", "Label")
buttons = buttons.replace("cleanup = .", "self.cleanup = .")
buttons = re.sub(r"^\s*\.tint\(BrandTheme.semanticDanger\)$", "", buttons, flags=re.M)
alert = extract(source, r"\.alert\(item: \$cleanup\) \{ action in\n(.*?)\n        \}\n    \}\n\n    @ViewBuilder")
alert = alert.replace("{ onRemoveLocal(", "{ self.onRemoveLocal(").replace("{ onClearSaved(", "{ self.onClearSaved(")
def action(callback):
    return extract(screen, callback + r": \{ store.send\((\.[A-Za-z]+\(\$0\))\) \}")

with pane.with_name("FrozenHistoryCleanup.swift").open("x") as target:
    target.write("""import Foundation
@MainActor final class FrozenHistoryCleanup {
    typealias Text = String
    struct Label {
        let title: String
        init(_ text: String, systemImage: String) { title = text }
    }
    struct Button {
        var title: String
        var perform: () -> Void
        static func cancel() -> Self { Self(title: "", perform: {}) }
        static func destructive(_ title: String, action: @escaping () -> Void) -> Self {
            Self(title: title, perform: action)
        }
    }
    struct Alert {
        var title, message: Text
        var primaryButton, secondaryButton: Button
    }
    var onRemoveLocal: (String) -> Void
    var onClearSaved: (String) -> Void
    var cleanup: Cleanup?
    var options: [Button] = []
    func button(action: @escaping () -> Void, label: () -> Label) {
        options.append(Button(title: label().title, perform: action))
    }
""")
    target.write(cleanup)
    target.write(f"""
    let fullSwipe = {full_swipe}
    init(send: @escaping (WorkHistoryFeature.Action) -> Void) {{
        onRemoveLocal = {{ send({action("onRemoveLocal")}) }}
        onClearSaved = {{ send({action("onClearSaved")}) }}
    }}
    func reveal(_ row: WorkHistoryRow) {{
{buttons}
    }}
    func alert(_ action: Cleanup) -> Alert {{
{alert}
    }}
}}
""")

# Two dependency slots are immutable in the archived client. Make only these
# assignable on its staged value so a recorder can receive the actual request
# and independently supply the next history delivery or an I/O error.
client = worker / "Runtime/WorkerLocalDataClient.swift"
code = client.read_text()
for name in ("close", "history"):
    key = f"    let {name}: @Sendable"
    if code.count(key) != 1:
        raise ValueError(f"Missing LocalData operation {name}")
    code = code.replace(key, f"    var {name}: @Sendable")
client.write_text(code)
