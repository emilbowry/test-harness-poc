package android.content.pm

class PackageManager(private val camera: Boolean) {
    companion object { const val FEATURE_CAMERA_ANY = "android.hardware.camera.any" }
    fun hasSystemFeature(feature: String) = feature == FEATURE_CAMERA_ANY && camera
}
