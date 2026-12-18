package com.visaris.inspect

import androidx.compose.ui.Modifier
import androidx.compose.material3.buttons
import org.json.JSONArray
import org.json.JSONObject

// Supply the menu received from the shared Worker, mount the production
// composable, press its named control and forward the actual event payload.
fun main(args: Array<String>) {
    val (button, id, title, length) = args
    val selected = args.drop(4).take(length.toInt())
    val options = args.drop(4 + selected.size).toList().chunked(2).map { (key, label) ->
        JSONObject("id" to key, "label" to label)
    }
    val menu = JSONObject("id" to id, "title" to title, "selected" to JSONArray(selected),
                          "options" to JSONArray(options))
    SurfaceFilters(JSONObject("menus" to JSONArray(listOf(menu)))) { channel, e ->
        check(channel == "surface" && e.getString("name") == "filterSelectionChanged")
        println(e.getString("id"))
        for (key in e.getJSONArray("selected").strings()) println(key)
    }
    val suffix = if (button == "clear") "select_all" else button
    buttons["work_surface_filter_" + id + "_" + suffix]?.invoke()
}

// Host ports used by SurfaceFilters.kt outside the menu interaction.
typealias Emit = (String, JSONObject) -> Unit
fun event(name: String, vararg fields: Pair<String, Any?>) = JSONObject("name" to name, *fields)
fun JSONArray.objects() = values.map { it as JSONObject }
fun JSONArray.strings() = values.map { it as String }
object brand { const val surface = 1; const val text = 2; const val accent = 3; const val border = 4 }
fun SearchField(query: String, update: (String) -> Unit, label: String, modifier: Modifier) {}
