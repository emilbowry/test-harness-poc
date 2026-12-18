import Foundation
import SwiftUI
@_private(sourceFile: "MultiSelectMenu.swift") import VisarisUI

// Use the same panel and selection binding as WorkSurfaceFilterBar. Private
// imports expose the button's action without editing the production source.
@main struct ObserveMenu {
    @MainActor final class Selection {
        var value: Set<String>
        init(_ value: Set<String>) { self.value = value }
    }

    @MainActor static func main() {
        let args = Array(CommandLine.arguments.dropFirst())
        let button = args[0], menu = args[1], title = args[2]
        guard let count = Int(args[3]), args.count >= 4 + count else { exit(11) }
        let selection = Selection(Set(args.dropFirst(4).prefix(count)))
        let options = stride(from: 4 + count, to: args.count, by: 2).map {
            SelectOption(label: args[$0 + 1], value: args[$0])
        }
        let binding = Binding(get: { selection.value }, set: { selection.value = $0 })
        let panel = MultiSelectPanel(options: options, selected: binding, searchPrompt: title, testId: menu)
        if button == "clear" {
            // The iOS Select All button writes this reset to the binding.
            binding.wrappedValue = []
        } else {
            guard let option = options.first(where: { "option_" + $0.value == button }) else { exit(10) }
            panel.toggle(option)
        }
        print(menu)
        for item in selection.value { print(item) }
    }
}
