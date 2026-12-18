package com.visaris.inspect

fun main() {
    val (installation, initial) = BridgeProtocol.readLines().let { it.first() to it.drop(1) }
    val submissions = mutableListOf<String>()
    // Only Firebase and the service transport are stand-ins. Android owns the
    // initial SDK lookup, token refresh handling and registration parameters.
    val client = AndroidPushRegistration(
        installation,
        { initial.first() },
        { id, platform, token ->
            val label = BridgeProtocol.escape(platform)
            val value = BridgeProtocol.escape(token)
            val owner = BridgeProtocol.escape(id)
            submissions += """{"installationId":$owner,"platform":$label,"token":$value}"""
        },
    )
    client.start()
    for (token in initial.drop(1)) client.onNewToken(token)
    println("""{"submissions":${submissions.joinToString(prefix = "[", postfix = "]")}}""")
}
