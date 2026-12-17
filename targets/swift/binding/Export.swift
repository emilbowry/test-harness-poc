import Foundation

@main
struct Export {
    static func main() {
        for arg in CommandLine.arguments.dropFirst() {
            let draft = Draft(raw: String(decoding: Data(base64Encoded: arg)!, as: UTF8.self))
            print("\(draft.eligible):\(Data(draft.cleaned.utf8).base64EncodedString())")
        }
    }
}
