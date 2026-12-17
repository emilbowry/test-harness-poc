package pocket

import android.os.Bundle
import android.util.JsonReader
import android.util.JsonToken
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.ExperimentalComposeUiApi
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.*
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.*
import org.json.JSONObject
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.util.UUID

private data class Submission(val revision: Long, val value: String, val key: UUID = UUID.randomUUID())
private enum class Status { Ready, Sending, Failed, Rejected, Confirmed }

private fun post(s: Submission): Status {
    val request = URL("http://127.0.0.1:18761/entries").openConnection() as HttpURLConnection
    return try {
        request.requestMethod = "POST"
        request.instanceFollowRedirects = false
        request.setRequestProperty("Content-Type", "application/json")
        request.setRequestProperty("Idempotency-Key", s.key.toString())
        request.connectTimeout = 30000
        request.readTimeout = 30000
        val bytes = JSONObject().put("text", s.value).toString().toByteArray()
        request.doOutput = true
        request.setFixedLengthStreamingMode(bytes.size)
        request.outputStream.use { it.write(bytes) }
        when (request.responseCode) {
            422 -> Status.Rejected
            200 -> JsonReader(request.inputStream.reader()).use { json ->
                if (json.peek() != JsonToken.BEGIN_OBJECT) return Status.Failed
                json.beginObject()
                if (!json.hasNext() || json.nextName() != "accepted" ||
                    json.peek() != JsonToken.BOOLEAN || !json.nextBoolean() || json.hasNext())
                    return Status.Failed
                json.endObject()
                if (json.peek() == JsonToken.END_DOCUMENT) Status.Confirmed else Status.Failed
            }
            else -> Status.Failed
        }
    } catch (_: IOException) {
        Status.Failed
    } finally {
        request.disconnect()
    }
}

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            MaterialTheme(colorScheme = lightColorScheme(primary = Color(0xff195a4c))) { Form() }
        }
    }
}

@OptIn(ExperimentalComposeUiApi::class)
@Composable
private fun Form() {
    var draft by remember { mutableStateOf("") }
    var revision by remember { mutableLongStateOf(0) }
    var last by remember { mutableStateOf<Submission?>(null) }
    var status by remember { mutableStateOf(Status.Ready) }
    val scope = rememberCoroutineScope()
    val entry = Entry(draft)
    val busy = status == Status.Sending
    val retry = status == Status.Failed && last?.revision == revision

    fun send(replay: Boolean) {
        if (status == Status.Sending || !Entry(draft).eligible) return
        val captured = if (replay) {
            if (status != Status.Failed || last?.revision != revision) return
            last ?: return
        } else Submission(revision, Entry(draft).text)
        last = captured
        status = Status.Sending
        scope.launch {
            val response = async(Dispatchers.IO) { post(captured) }
            withFrameNanos { }
            withFrameNanos { }
            status = withTimeoutOrNull(30000) { response.await() } ?: Status.Failed
        }
    }

    Column(Modifier.fillMaxSize().background(Color(0xfff7f7f1)).safeDrawingPadding()
        .verticalScroll(rememberScrollState()).padding(horizontal = 26.dp, vertical = 42.dp)
        .semantics { testTagsAsResourceId = true }) {
        Text("POCKET", color = MaterialTheme.colorScheme.primary, letterSpacing = 3.sp,
            fontWeight = FontWeight.Bold)
        Spacer(Modifier.height(28.dp))
        Text("New entry", fontSize = 34.sp, fontWeight = FontWeight.Bold)
        Text("Use 1–5 Unicode scalars. Spaces at either end are trimmed.",
            modifier = Modifier.padding(top = 8.dp, bottom = 22.dp))
        OutlinedTextField(draft, { value ->
            if (value != draft) {
                draft = value
                revision++
                if (status != Status.Sending) status = Status.Ready
            }
        }, label = { Text("Draft") }, modifier = Modifier.fillMaxWidth().testTag("draft"),
            keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.None, autoCorrectEnabled = false),
            supportingText = { Text("${entry.count} / 5") }, isError = entry.count > 5)
        Spacer(Modifier.height(16.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Button({ send(false) }, enabled = entry.eligible && !busy,
                modifier = Modifier.weight(1f).height(50.dp).testTag("submit")) { Text("Submit") }
            if (retry) OutlinedButton({ send(true) }, modifier = Modifier.height(50.dp).testTag("retry")) {
                Text("Retry")
            }
        }
        val message = when (status) {
            Status.Ready -> ""
            Status.Confirmed -> "Confirmed: ${last?.value}"
            Status.Sending -> "Pending"
            Status.Rejected -> "Validation error"
            Status.Failed -> "Submission failed"
        }
        if (message.isNotEmpty()) Text(message, fontWeight = FontWeight.SemiBold,
            modifier = Modifier.padding(top = 18.dp).testTag("status")
                .semantics { liveRegion = LiveRegionMode.Polite })
    }
}
