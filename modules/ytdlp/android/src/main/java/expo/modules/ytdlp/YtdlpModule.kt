package expo.modules.ytdlp

import android.app.NotificationManager
import android.content.ContentValues
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.webkit.MimeTypeMap
import com.yausername.ffmpeg.FFmpeg
import com.yausername.youtubedl_android.YoutubeDL
import com.yausername.youtubedl_android.YoutubeDLRequest
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import kotlin.concurrent.thread

class YtdlpModule : Module() {
  private val context get() = requireNotNull(appContext.reactContext).applicationContext
  private var ready = false

  @Synchronized private fun setup() {
    if (ready) return
    YoutubeDL.getInstance().init(context)
    FFmpeg.getInstance().init(context)
    ready = true
  }

  private fun background(promise: Promise, work: () -> Any?) {
    thread {
      try { setup(); promise.resolve(work()) }
      catch (e: Throwable) { promise.reject("YTDLP", e.message ?: e.toString(), e) }
    }
  }

  private fun request(url: String, args: List<String>): YoutubeDLRequest {
    require(url.startsWith("https://")) { "Enter an https link" }
    return YoutubeDLRequest(url).apply { addCommands(args) }
  }

  override fun definition() = ModuleDefinition {
    Name("Ytdlp")
    Events("onProgress", "onShare")

    OnNewIntent { intent -> sharedText(intent)?.let { sendEvent("onShare", mapOf("text" to it)) } }

    Function("getSharedText") {
      val intent = appContext.currentActivity?.intent
      val text = intent?.let { sharedText(it) }
      intent?.removeExtra(Intent.EXTRA_TEXT)
      text
    }

    AsyncFunction("version") { promise: Promise ->
      background(promise) { YoutubeDL.getInstance().version(context) }
    }

    AsyncFunction("update") { nightly: Boolean, promise: Promise ->
      background(promise) {
        check(DownloadService.active.isEmpty()) { "Wait for downloads to finish" }
        val channel = if (nightly) YoutubeDL.UpdateChannel.NIGHTLY else YoutubeDL.UpdateChannel.STABLE
        YoutubeDL.getInstance().updateYoutubeDL(context, channel)?.name
      }
    }

    AsyncFunction("getInfo") { url: String, promise: Promise ->
      background(promise) {
        YoutubeDL.getInstance().execute(request(url, listOf("--dump-single-json", "--no-playlist"))).out
      }
    }

    AsyncFunction("download") { id: String, url: String, args: List<String>, promise: Promise ->
      background(promise) { download(id, url, args) }
    }

    AsyncFunction("cancel") { id: String -> YoutubeDL.getInstance().destroyProcessById(id) }

    AsyncFunction("open") { uri: String, mime: String ->
      start(Intent(Intent.ACTION_VIEW).setDataAndType(Uri.parse(uri), mime))
    }

    AsyncFunction("share") { uri: String, mime: String ->
      val send = Intent(Intent.ACTION_SEND).setType(mime).putExtra(Intent.EXTRA_STREAM, Uri.parse(uri))
      send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      start(Intent.createChooser(send, "Share"))
    }

    AsyncFunction("remove") { uri: String -> context.contentResolver.delete(Uri.parse(uri), null, null) }
  }

  private fun sharedText(intent: Intent) =
    if (intent.action == Intent.ACTION_SEND) intent.getStringExtra(Intent.EXTRA_TEXT) else null

  private fun start(intent: Intent) {
    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_GRANT_READ_URI_PERMISSION)
    context.startActivity(intent)
  }

  private fun download(id: String, url: String, args: List<String>): List<Map<String, String>> {
    check(Build.VERSION.SDK_INT >= 29) { "VidWharf needs Android 10 or later" }
    val dir = File(context.cacheDir, "dl/$id").apply { mkdirs() }
    val request = request(url, args).apply { addOption("-o", "${dir.absolutePath}/%(title).80B [%(id)s].%(ext)s") }
    val service = Intent(context, DownloadService::class.java)
    DownloadService.active.add(id)
    try {
      context.startForegroundService(service)
      var last = 0L
      YoutubeDL.getInstance().execute(request, id) { percent, _, line ->
        sendEvent("onProgress", mapOf("id" to id, "percent" to percent, "line" to line))
        if (System.currentTimeMillis() - last > 1000 && DownloadService.active.contains(id)) {
          last = System.currentTimeMillis()
          context.getSystemService(NotificationManager::class.java).notify(1,
            DownloadService.notification(context, "${DownloadService.active.size} downloading", percent.toInt()))
        }
      }
      val files = dir.listFiles()?.filter { it.isFile && it.extension !in listOf("part", "ytdl") }.orEmpty()
      check(files.isNotEmpty()) { "No file was produced" }
      return files.map { save(it) }
    } finally {
      DownloadService.active.remove(id)
      if (DownloadService.active.isEmpty()) context.stopService(service)
      dir.deleteRecursively()
    }
  }

  private fun save(file: File): Map<String, String> {
    val mime = MimeTypeMap.getSingleton().getMimeTypeFromExtension(file.extension.lowercase()) ?: "application/octet-stream"
    val resolver = context.contentResolver
    val values = ContentValues().apply {
      put(MediaStore.Downloads.DISPLAY_NAME, file.name)
      put(MediaStore.Downloads.MIME_TYPE, mime)
      put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/VidWharf")
      put(MediaStore.Downloads.IS_PENDING, 1)
    }
    val uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values) ?: error("Could not save the file")
    resolver.openOutputStream(uri)!!.use { out -> file.inputStream().use { it.copyTo(out) } }
    resolver.update(uri, ContentValues().apply { put(MediaStore.Downloads.IS_PENDING, 0) }, null, null)
    return mapOf("name" to file.name, "uri" to uri.toString(), "mime" to mime)
  }
}
