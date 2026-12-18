import PhotosUI
import UIKit

@MainActor enum PlatformPresentationContext {
    static func topViewController() -> UIViewController? { UIViewController() }
}

// The result is intentionally cancelled after observing the presented picker.
// The production presenter selects and configures the controller.
@MainActor final class CancelCapture: PickerDelegate {
    private let completion: (PhotoCaptureResult) -> Void
    init(maximumBytes: Int, completion: @escaping (PhotoCaptureResult) -> Void) {
        self.completion = completion
    }
    func cancel() { completion(.cancelled) }
}
typealias CameraCaptureCoordinator = CancelCapture
typealias LibraryCaptureCoordinator = CancelCapture

@main struct Observe {
    @MainActor static func main() async {
        UIImagePickerController.cameraAvailable = CommandLine.arguments[1] == "true"
        _ = await PhotoCaptureClient.live().capture()
        for controller in UIViewController.presented {
            if let image = controller as? UIImagePickerController {
                print(image.sourceType == .camera ? "camera" : "library")
            } else if controller is PHPickerViewController {
                print("library")
            }
        }
    }
}
