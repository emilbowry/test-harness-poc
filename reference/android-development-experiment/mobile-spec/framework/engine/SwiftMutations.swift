import Foundation
import SwiftParser
import SwiftSyntax

// Expression tokens only. Strings are eligible only as literal URL destinations.
struct Site: Codable {
    let offset: Int
    let before: String
    let after: String
    let kind: String
}
let path = CommandLine.arguments[1]
let tree = Parser.parse(source: try String(contentsOfFile: path, encoding: .utf8))
guard !tree.hasError else { throw CocoaError(.fileReadCorruptFile) }
let operators = ["<": "<=", "<=": "<", ">": ">=", ">=": ">",
                 "==": "!=", "!=": "==", "&&": "||", "||": "&&", "+": "-", "-": "+"]
var sites: [Site] = []
for token in tree.tokens(viewMode: .sourceAccurate) {
    let text = token.text
    func add(_ replacement: String, _ kind: String) {
        sites.append(Site(offset: token.positionAfterSkippingLeadingTrivia.utf8Offset,
                          before: text, after: replacement, kind: kind))
    }
    switch token.tokenKind {
    case .keyword(.true), .keyword(.false):
        if token.parent?.is(BooleanLiteralExprSyntax.self) == true { add(text == "true" ? "false" : "true", "boolean") }
    case .binaryOperator:
        if let replacement = operators[text] { add(replacement, "binary") }
    case .prefixOperator("!"): add("", "omit-not")
    case .integerLiteral:
        if let n = Int(text), n < Int.max { add(String(n + 1), "increment") }
    case .stringSegment:
        if text.hasPrefix("https://"),
           let literal = token.parent?.parent?.parent?.as(StringLiteralExprSyntax.self),
           literal.segments.count == 1,
           let arg = literal.parent?.as(LabeledExprSyntax.self), arg.label?.text == "string",
           let call = arg.parent?.parent?.as(FunctionCallExprSyntax.self),
           call.calledExpression.trimmedDescription == "URL" {
            add(text + "changed", "destination-path")
        }
    default: break
    }
}
FileHandle.standardOutput.write(try JSONEncoder().encode(sites))
