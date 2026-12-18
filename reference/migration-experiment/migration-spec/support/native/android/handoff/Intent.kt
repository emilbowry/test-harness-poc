package android.content

import android.os.Bundle

class Intent(val action: String? = null) {
    var extras: Bundle? = null

    private fun ensureExtras(): Bundle {
        val current = extras
        if (current != null) return current
        return Bundle().also { extras = it }
    }

    fun putExtra(name: String, value: String?): Intent {
        ensureExtras().putString(name, value)
        return this
    }

    fun putExtra(name: String, value: Int): Intent {
        ensureExtras().putInt(name, value)
        return this
    }

    fun getStringExtra(name: String): String? = extras?.getString(name)

    fun getIntExtra(name: String, defaultValue: Int): Int = extras?.getInt(name, defaultValue) ?: defaultValue

    fun hasExtra(name: String): Boolean = extras?.containsKey(name) == true

    fun removeExtra(name: String) {
        extras?.remove(name)
    }
}
