extension LocalDataRuntime {
    func trialPorts() -> LocalDataNativePorts { nativePorts }

    // Finish a real subscriber synchronously at the observation boundary, then drain it.
    // This avoids scheduling and timeouts as a proxy for the absence of notifications.
    func trialSignals() -> (AsyncStream<Void>, AsyncStream<Void>, @Sendable () -> Void) {
        let projection = projectionChanges(), outbound = outboundChanges()
        let p = Array(projectionChangeContinuations.values), o = Array(outboundChangeContinuations.values)
        return (projection, outbound, {
            p.forEach { $0.finish() }
            o.forEach { $0.finish() }
        })
    }
}
