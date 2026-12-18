"""Expose private actions from the pinned SwiftUI form in a disposable source archive.

Keep every line of ready/attach/submit and the HTTP encoding, dispatch, response
and status checks. Resolve property wrappers as in-memory storage and redirect
the platform dependencies, including the UIKit image adapter. View expressions
and structural field blocks are extracted from their actual controls. Never
write into a source checkout.
"""
from pathlib import Path
import os
import re
import sys

stage, suite = map(Path, sys.argv[1:])
home = Path(os.environ["PROJECT_LOCAL_HOME"]).resolve()
if stage.resolve() != Path.cwd() / "source" or not stage.resolve().is_relative_to(home):
    raise ValueError("Expected a disposable Swift archive in the project home")
app = stage / "mobile/ios/VisarisInspect/Application/Sources/VisarisInspectApplication"
view = (app / "Settings/FeedbackView.swift").read_text()
http = (app / "Platform/Remote/ContractHTTPClient.swift").read_text()
settings = (app / "Settings/SettingsPane.swift").read_text()
login = (app / "Session/LoginView.swift").read_text()


def capture(source, pattern):
    values = re.findall(pattern, source, re.S)
    if len(values) != 1:
        raise ValueError(f"Frozen feedback seam changed at {pattern}")
    return values[0]


def replace(source, old, new):
    if source.count(old) != 1:
        raise ValueError(f"Frozen feedback seam changed at {old}")
    return source.replace(old, new)


def extract_braced_block(source, open_brace_index):
    """Return (inner_body, end_index_exclusive) for the balanced brace block starting at open_brace_index."""
    if source[open_brace_index] != "{":
        raise ValueError("Expected opening brace for structural block")
    depth = 0
    in_string = False
    escaped = False
    i = open_brace_index
    while i < len(source):
        ch = source[i]
        if in_string:
            if escaped:
                escaped = False
            elif ch == "\\":
                escaped = True
            elif ch == '"':
                in_string = False
        else:
            if ch == '"':
                in_string = True
            elif ch == "{":
                depth += 1
            elif ch == "}":
                depth -= 1
                if depth == 0:
                    return source[open_brace_index + 1:i], i + 1
        i += 1
    raise ValueError("Unbalanced braces in Swift view source")


def split_conditional_block(source, header_pattern):
    """Find a unique conditional block and return (guard_expr, block_body, source_without_block)."""
    matches = list(re.finditer(header_pattern, source))
    if len(matches) != 1:
        raise ValueError(f"Expected unique block matching {header_pattern}")
    m = matches[0]
    brace = source.index("{", m.end() - 1)
    body, end = extract_braced_block(source, brace)
    guard_expr = m.group(1) if m.lastindex else ""
    without = source[:m.start()] + source[end:]
    return guard_expr, body, without


payload = view[view.index("private struct FeedbackPhoto"):view.index("struct FeedbackView: View")]
fields = view[view.index("    @State"):view.index("    var body: some View")]
fields = fields.replace("@State private var", "var").replace("private var ready", "var ready")
actions = view[view.index("    @MainActor private func attach"):].rstrip().removesuffix("}")
actions = actions.replace("@MainActor private func", "func")
actions = replace(actions, "#if canImport(UIKit)", "")
actions = replace(actions, "#endif", "")
actions = replace(actions, "UIImage(data:", "FeedbackImage(data:")
actions = replace(actions, "PhotoCompression.jpeg(", "runtime.jpeg(")
actions = replace(actions, "try await PlatformComposition.platformRuntime()", "self.runtime")
actions = replace(actions, "ProcessInfo.processInfo.operatingSystemVersionString", "runtime.osName")
actions = actions.replace("Bundle.main.object", "runtime.object")
fields = replace(fields, "PhotosPickerItem", "FeedbackPickerItem")
ready = fields[fields.index("    var ready: Bool"):]
fields = fields[:fields.index("    var ready: Bool")]
actions = replace(actions, "PhotosPickerItem", "FeedbackPickerItem")
layout = view[view.index("    var body: some View"):view.index("    @MainActor private func attach")]
appear = capture(layout, r"\.onAppear \{ (.*?) \}\n")
change = capture(layout, r"\.onChange\(of: selectedPhotos\) \{ _, selection in\n(.*?)\n        \}")
change = replace(change, "Task { await attach(selection) }", "await attach(selection)")
remove = capture(layout, r'Button\("Remove photo .*?\{\s*(.*?)\n\s*\}')
reset = capture(layout, r'Button\("Send another report"\) \{ (.*?) \}')
edit_disabled = capture(layout, r"\n        \.disabled\((.*?)\)\n")
send_disabled = capture(layout, r"\.disabled\(([^\n]+)\)\s*\.accessibilityIdentifier\(\"feedback_send\"")
progress = capture(layout, r"if (\w+) \{ ProgressView\(\) \}")
capacity = capture(layout, r"maxSelectionCount: (.*?), matching: ")
picker_disabled = capture(layout, r"\.disabled\(([^\n]+)\)\s*\.accessibilityIdentifier\(\"feedback_add_photo\"")
number_label = capture(layout, r'Button\(("[^"\n]+"), role: \.destructive')
count_label = capture(layout, r'header: \{\s*Text\(("[^"]+")\)')
footer = capture(layout, r'footer: \{\s*Text\(("[^"]+")\)')
kind_options = re.findall(r'\.tag\(("[^"]+")\)', layout)

# Structurally split controls outside vs inside `if kind == "bug" { ... }` rather than slicing.
kind_guard, bug_block, outer_layout = split_conditional_block(layout, r'if\s+(kind\s*==\s*"bug")\s*\{')
common_fields = re.findall(r'TextField\("[^"]+",\s*text:\s*\$(\w+)', outer_layout)
bug_fields = re.findall(r'TextField\("[^"]+",\s*text:\s*\$(\w+)', bug_block)
multiline_common = re.findall(r'TextField\("[^"]+",\s*text:\s*\$(\w+)\s*,\s*axis:\s*\.vertical\s*\)', outer_layout)
multiline_bug = re.findall(r'TextField\("[^"]+",\s*text:\s*\$(\w+)\s*,\s*axis:\s*\.vertical\s*\)', bug_block)
if not common_fields or not bug_fields or not kind_options:
    raise ValueError("Feedback field bindings changed")

# Structurally inspect the photo row so removal availability without a readable
# preview (8.4.11) is observed from the actual SwiftUI control hierarchy.
_, photo_row_block, _ = split_conditional_block(layout, r'ForEach\(photos\.indices,\s*id:\s*\\\.self\)\s*\{')
_, _, photo_row_without_preview = split_conditional_block(photo_row_block, r'if\s+(let\s+image\s*=\s*UIImage\(data:\s*photos\[index\]\))\s*\{')
remove_outside_preview = bool(re.search(r'Button\("Remove photo \\\(index \+ 1\)",\s*role:\s*\.destructive\)', photo_row_without_preview))

ids = lambda values: ", ".join(f'"{v}"' for v in values)
receipt = capture(layout, r'if let reference \{\s*Section\(("[^"]+")\)')
explanation = capture(layout, r'Section\("Feedback sent"\) \{\s*Text\(("[^"]+")\)')
selectable = capture(layout, r'LabeledContent\("Reference", value: reference\)\s*\.textSelection\(\.(\w+)\)')
link = capture(settings, r'struct PrivacyPolicyLink: View \{.*?var body: some View \{(.*?)\n    \}')
link = replace(link, 'Link("Privacy Policy", destination: destination)', 'return destination.absoluteString')
login_link = capture(login, r'(PrivacyPolicyLink\(\))\s*\.font\(')
support_link = capture(settings, r'Section\("Support"\).*?(PrivacyPolicyLink\(\))\s*\.accessibilityIdentifier')
# No SwiftUI state is shared across tests. Both call sites instantiate the
# pinned link expression. Native link activation and navigation stay untested.
policy = f"""
struct FeedbackPolicyDestination {{
    private func PrivacyPolicyLink() -> String? {{
        {link}
        return nil
    }}
    var loginURL: String? {{ {login_link} }}
    var supportURL: String? {{ {support_link} }}
}}
"""
projection = f"""
@MainActor final class RecordedFeedbackForm {{
    let accountSubject: String
    let userName: String
    let runtime: FeedbackRuntime
    init(accountSubject: String, userName: String, runtime: FeedbackRuntime) {{
        self.accountSubject = accountSubject
        self.userName = userName
        self.runtime = runtime
    }}
{fields}
    func appear() {{ {appear} }}
    func another() {{ {reset} }}
    func remove(_ index: Int) {{ {remove} }}
    func changed(_ selection: [FeedbackPickerItem]) async {{
        selectedPhotos = selection
{change}
    }}
    var kinds: [String] {{ [{", ".join(kind_options)}] }}
    var common: [String] {{ [{ids(common_fields)}] }}
    var bugFields: [String] {{ {kind_guard} ? [{ids(bug_fields)}] : [] }}
    var multilineFields: [String] {{ [{ids(multiline_common)}] + ({kind_guard} ? [{ids(multiline_bug)}] : []) }}
    var removeOutsidePreview: Bool {{ {"true" if remove_outside_preview else "false"} && FeedbackImage(data: Data()) == nil }}
    var notice: String {{ {footer} }}
    var editingDisabled: Bool {{ {edit_disabled} }}
    var sendDisabled: Bool {{ {send_disabled} }}
    var progress: Bool {{ {progress} }}
    var pickerMaximum: Int {{ {capacity} }}
    var pickerDisabled: Bool {{ {picker_disabled} }}
    var countLabel: String {{ {count_label} }}
    var removeLabels: [String] {{ photos.indices.map {{ index in {number_label} }} }}
    var successTitle: String {{ reference == nil ? "" : {receipt} }}
    var receiptExplanation: String {{ reference == nil ? "" : {explanation} }}
    var selection: String {{ reference == nil ? "" : "{selectable}" }}
}}
"""
# Extract complete method bodies verbatim. Substitution is limited to the
# session type and default, so actual ContractRequest/RemoteFailure are used.
client = http[http.index("public struct ContractHTTPClient"):http.index("    public func send<Response:")]
client += http[http.index("    private func encoded<"):]
client = replace(client, "ContractHTTPClient", "RecordedFeedbackHTTP")
client = client.replace("public ", "").replace("URLSession", "FeedbackRuntime")
client = replace(client, "transport: FeedbackRuntime = .shared", "transport: FeedbackRuntime")
ports = (suite / "Ports.swift").read_text()
# Mutation selection must stay off the fixture transport. Split the
# extracted validation, import, submission and HTTP methods from the ports.
for name, contents in {
    "RecordedFeedback": ports + "\n" + projection,
    "RecordedFeedbackPolicy": policy,
    "RecordedFeedbackActions": payload + "extension RecordedFeedbackForm {\n" + ready + actions + "}\n",
    "RecordedFeedbackHTTP": client,
}.items():
    with (app / "Settings" / (name + ".swift")).open("x") as output:
        if name != "RecordedFeedback":
            output.write("import Foundation\nimport VisarisContracts\n")
        output.write(contents)
