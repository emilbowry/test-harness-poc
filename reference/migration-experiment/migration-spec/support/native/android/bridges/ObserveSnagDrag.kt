package com.visaris.inspect

/**
 * Conformance harness for Requirement 21.3 (AndroidSnagDrag + TrainGeometry.kt).
 * Input lines on stdin:
 *   0: initialX
 *   1: initialY
 *   2: initialZ
 *   3: canvasWidth
 *   4: canvasHeight
 *   5: zoomScale
 *   6: dragX
 *   7: dragY
 *   8: action ("confirm" | "cancel")
 */
fun main() {
    val lines = BridgeProtocol.readLines()
    val initialX = lines[0].toDouble()
    val initialY = lines[1].toDouble()
    val initialZ = lines[2].toDouble()
    val canvasWidth = lines[3].toDouble()
    val canvasHeight = lines[4].toDouble()
    val zoomScale = lines[5].toDouble()
    val dragX = lines[6].toDouble()
    val dragY = lines[7].toDouble()
    val action = lines[8]

    val drag = AndroidSnagDrag(initialX, initialY, initialZ)
    drag.updateDrag(dragX, dragY, canvasWidth, canvasHeight, zoomScale)
    val preview = BridgeProtocol.point3(drag.previewX, drag.previewY, drag.previewZ)
    if (action == "confirm") drag.confirm() else drag.cancel()

    println(
        "{" +
            "\"preview\":$preview," +
            "\"final\":${BridgeProtocol.point3(drag.finalX, drag.finalY, drag.finalZ)}," +
            "\"committed\":${drag.committed}" +
            "}"
    )
}
