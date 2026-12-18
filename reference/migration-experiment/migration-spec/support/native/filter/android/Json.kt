package org.json

class JSONArray(val values: Collection<*>)
class JSONObject(vararg pairs: Pair<String, Any?>) {
    private val fields = mapOf(*pairs)
    fun optJSONObject(key: String) = fields[key] as? JSONObject
    fun getJSONArray(key: String) = fields.getValue(key) as JSONArray
    fun getString(key: String) = fields.getValue(key) as String
    fun getBoolean(key: String) = fields.getValue(key) as Boolean
}
