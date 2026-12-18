import UIKit

public struct PHPickerConfiguration {
    public enum Filter { case images }
    public var filter: Filter?
    public var selectionLimit = 0
    public init() {}
}
@MainActor public final class PHPickerViewController: UIViewController {
    public init(configuration: PHPickerConfiguration) { super.init() }
}
