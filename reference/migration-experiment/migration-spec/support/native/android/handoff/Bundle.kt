package android.os

class Bundle(private val values: MutableMap<String, Any?> = linkedMapOf()) {
    fun putString(key: String, value: String?) {
        values[key] = value
    }

    fun putInt(key: String, value: Int) {
        values[key] = value
    }

    fun getString(key: String): String? = values[key] as? String

    fun getInt(key: String, defaultValue: Int = 0): Int = (values[key] as? Int) ?: defaultValue

    fun get(key: String): Any? = values[key]

    fun containsKey(key: String): Boolean = values.containsKey(key)

    fun keySet(): Set<String> = values.keys.toSet()

    fun remove(key: String) {
        values.remove(key)
    }
}
