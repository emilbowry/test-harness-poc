"""Expose the frozen client's existing ports on a disposable value only."""
from pathlib import Path
import os
import sys

source = Path(sys.argv[1]).resolve()
home = Path(os.environ["PROJECT_LOCAL_HOME"]).resolve()
if not source.is_relative_to(home) or source.name != "source":
    raise ValueError("Interaction preparation needs an isolated archive")
client = source / "mobile/ios/VisarisInspect/Application/Sources/VisarisInspectApplication/Worker/Runtime/WorkerLocalDataClient.swift"
if client.is_symlink() or not client.resolve().is_relative_to(source):
    raise ValueError("Unexpected client path")
code = client.read_text()
# No operation bodies change. The tests wrap save/edit and substitute only
# the external projection, action and sign-off ports on their own copy.
for name in ("save", "edit", "vehicleTarget", "workSurface", "signOff", "performAction", "deleteItem"):
    original = f"    let {name}: @Sendable"
    if code.count(original) != 1:
        raise ValueError(f"Changed worker port {name}")
    code = code.replace(original, f"    var {name}: @Sendable")
client.write_text(code)

# A host process has no mounted SwiftUI list to own @State. Give its
# unmodified request handler an externally owned binding for the same
# pending request. Keep the item callbacks and the confirmation closure.
rows = client.parent.parent / "WorkSurface/WorkSurfaceItemList.swift"
if rows.is_symlink() or not rows.resolve().is_relative_to(source):
    raise ValueError("Unexpected item list path")
code = rows.read_text()
state = "    @State private var deletion: EditorConfirmationRequest?"
action = "    private func requestRowAction("
if code.count(state) != 1 or code.count(action) != 1:
    raise ValueError("Changed row confirmation owner")
rows.write_text(code.replace(action, "    func requestRowAction(").replace(state, """    @Binding var deletion: EditorConfirmationRequest?

    init(content: WorkSurfaceContent, callbacks: WorkSurfaceCallbacks,
         deletion: Binding<EditorConfirmationRequest?> = .constant(nil)) {
        self.content = content
        self.callbacks = callbacks
        self._deletion = deletion
    }"""))

# Expose SignOffPane's @State reviewMessage as an externally observable @Binding
# and factor its exact button action body into tapSignOff() so host tests observe
# the real blocked sign-off refusal alert state without inventing trigger logic.
signoff = client.parent.parent / "SignOff/SignOffPane.swift"
if signoff.is_symlink() or not signoff.resolve().is_relative_to(source):
    raise ValueError("Unexpected sign-off pane path")
code = signoff.read_text()
review_state = "    @State private var reviewMessage: String?"
trigger_block = """                action: {
                    if let message = action.reviewMessage {
                        reviewMessage = message
                    } else {
                        onSignOffTapped()
                    }
                },"""
if code.count(review_state) != 1 or code.count(trigger_block) != 1:
    raise ValueError("Changed sign-off pane trigger structure")
code = code.replace(review_state, """    @Binding var reviewMessage: String?

    init(
        presentation: SignOffPresentation,
        onSignOffTapped: @escaping () -> Void,
        onCompleteAllConfirmed: @escaping () -> Void,
        onCompleteAllCancelled: @escaping () -> Void,
        onBlockerTapped: @escaping () -> Void,
        onBlockerSheetDismissed: @escaping () -> Void,
        onCompleteAllTapped: @escaping () -> Void,
        reviewMessage: Binding<String?> = .constant(nil)
    ) {
        self.presentation = presentation
        self.onSignOffTapped = onSignOffTapped
        self.onCompleteAllConfirmed = onCompleteAllConfirmed
        self.onCompleteAllCancelled = onCompleteAllCancelled
        self.onBlockerTapped = onBlockerTapped
        self.onBlockerSheetDismissed = onBlockerSheetDismissed
        self.onCompleteAllTapped = onCompleteAllTapped
        self._reviewMessage = reviewMessage
    }

    func tapSignOff() {
        guard let action = presentation.action, action.isEnabled else { return }
        if let message = action.reviewMessage {
            reviewMessage = message
        } else {
            onSignOffTapped()
        }
    }""").replace(trigger_block, """                action: tapSignOff,""")
signoff.write_text(code)

# Expose WorkSurfaceView's exact hit-testing gate for the mode toggle so host tests
# exercise the actual surface suppression guard instead of injecting unreachable
# reducer actions behind a hidden control.
surface_view = client.parent.parent / "WorkSurface/WorkSurfaceView.swift"
if surface_view.is_symlink() or not surface_view.resolve().is_relative_to(source):
    raise ValueError("Unexpected work surface view path")
code = surface_view.read_text()
toggle_guard = """        let showsModeToggle = content.interaction.showsModeToggle
        if showsModeToggle || content.reservesModeToggleSpace {
            WorkSurfaceModeToggle(
                mode: content.interaction.mode,
                onModeSelected: callbacks.onModeSelected
            )
            .opacity(showsModeToggle ? 1 : 0)
            .allowsHitTesting(showsModeToggle)
            .accessibilityHidden(!showsModeToggle)
        }"""
if code.count(toggle_guard) != 1:
    raise ValueError("Changed work surface mode toggle guard")
code = code.replace("    private var screenBody: some View {", """    func tapMode(_ mode: WorkSurfaceMode) {
        let content = screen.content
        let showsModeToggle = content.interaction.showsModeToggle
        if (showsModeToggle || content.reservesModeToggleSpace) && showsModeToggle {
            callbacks.onModeSelected(mode)
        }
    }

    private var screenBody: some View {""")
surface_view.write_text(code)
