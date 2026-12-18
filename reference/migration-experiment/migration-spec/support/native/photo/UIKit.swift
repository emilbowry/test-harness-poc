// Record modal presentations at the platform boundary. End each one by
// cancellation so that no image data or physical camera is required.
@MainActor public protocol PickerDelegate: AnyObject {
    func cancel()
}

@MainActor open class UIViewController {
    public static var presented: [UIViewController] = []
    public weak var delegate: (any PickerDelegate)?
    public init() {}
    public func present(_ picker: UIViewController, animated: Bool) {
        Self.presented.append(picker)
        picker.delegate?.cancel()
    }
}

@MainActor public final class UIImagePickerController: UIViewController {
    public enum SourceType { case camera, photoLibrary, savedPhotosAlbum }
    public enum CameraCaptureMode { case photo, video }
    public static var cameraAvailable = false
    public static func isSourceTypeAvailable(_ source: SourceType) -> Bool {
        source != .camera || cameraAvailable
    }
    public var sourceType = SourceType.photoLibrary
    public var cameraCaptureMode = CameraCaptureMode.photo
}
