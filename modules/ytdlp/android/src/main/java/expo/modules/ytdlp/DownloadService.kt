package expo.modules.ytdlp

import android.app.*
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.IBinder
import com.yausername.youtubedl_android.YoutubeDL
import java.util.concurrent.ConcurrentHashMap

// Keeps the app alive while downloads run, with a progress notification
class DownloadService : Service() {
  companion object {
    val active: MutableSet<String> = ConcurrentHashMap.newKeySet()

    fun notification(context: Context, text: String, percent: Int): Notification {
      val manager = context.getSystemService(NotificationManager::class.java)
      if (Build.VERSION.SDK_INT >= 26) {
        manager.createNotificationChannel(NotificationChannel("downloads", "Downloads", NotificationManager.IMPORTANCE_LOW))
      }
      val cancel = PendingIntent.getService(context, 0,
        Intent(context, DownloadService::class.java).setAction("cancel"), PendingIntent.FLAG_IMMUTABLE)
      @Suppress("DEPRECATION")
      val builder = if (Build.VERSION.SDK_INT >= 26) Notification.Builder(context, "downloads") else Notification.Builder(context)
      @Suppress("DEPRECATION")
      return builder.setSmallIcon(android.R.drawable.stat_sys_download)
        .setContentTitle("VidWharf").setContentText(text)
        .setProgress(100, percent.coerceIn(0, 100), percent < 0)
        .setOnlyAlertOnce(true).setOngoing(true)
        .addAction(android.R.drawable.ic_delete, "Cancel all", cancel)
        .build()
    }
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    startForeground(1, notification(this, "Downloading", -1))
    if (intent?.action == "cancel") active.toList().forEach { YoutubeDL.getInstance().destroyProcessById(it) }
    if (active.isEmpty()) stopSelf()
    return START_NOT_STICKY
  }

  // Android 15+ time limit for dataSync services
  override fun onTimeout(startId: Int, fgsType: Int) {
    active.toList().forEach { YoutubeDL.getInstance().destroyProcessById(it) }
    stopSelf()
  }
}
