package com.manhuagui.reader

import android.app.*
import android.content.Context
import android.content.Intent
import android.os.*

class Download_Service : Service() {
  companion object {
    private const val channel = "reader_downloads"
    private const val notificationId = 503
    @Volatile private var instance: Download_Service? = null
    @Volatile private var running = false
    @Volatile private var message = "准备下载"
    @Volatile private var timedOut = false

    private fun notification(context: Context): Notification {
      val launch = context.packageManager.getLaunchIntentForPackage(context.packageName)
      val builder =
        if (Build.VERSION.SDK_INT >= 26) Notification.Builder(context, channel)
        else Notification.Builder(context)
      if (launch != null)
        builder.setContentIntent(
          PendingIntent.getActivity(
            context,
            0,
            launch,
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
          )
        )
      return builder
        .setContentTitle(context.readerText("漫画柜阅读器 · 下载管理"))
        .setContentText(
          if (message.startsWith("正在下载 · 第 "))
            message
              .replace("正在下载", context.readerText("正在下载"))
              .replace("页", context.readerText("页"))
          else context.readerText(message)
        )
        .setSmallIcon(android.R.drawable.stat_sys_download)
        .setOnlyAlertOnce(true)
        .setOngoing(true)
        .build()
    }

    @Synchronized
    fun update(context: Context, text: String) {
      val intent = Intent(context, Download_Service::class.java)
      if (text.isEmpty()) {
        timedOut = false
        if (running) context.stopService(intent)
        running = false
        return
      }
      check(!timedOut)
      val changed = message != text
      message = text
      instance?.refreshWake()
      if (!running) {
        if (Build.VERSION.SDK_INT >= 26) context.startForegroundService(intent)
        else context.startService(intent)
        running = true
      } else if (changed) {
        val manager = context.getSystemService(NotificationManager::class.java)
        if (Build.VERSION.SDK_INT < 26 || manager.getNotificationChannel(channel) != null)
          manager.notify(notificationId, notification(context))
      }
    }
  }

  private var wake: PowerManager.WakeLock? = null

  private fun refreshWake() {
    val lock = wake ?: return
    if (message == "等待 Wi-Fi 连接") {
      if (lock.isHeld) lock.release()
    } else lock.acquire(90000L)
  }

  override fun onCreate() {
    super.onCreate()
    if (Build.VERSION.SDK_INT >= 26)
      getSystemService(NotificationManager::class.java)
        .createNotificationChannel(
          NotificationChannel(channel, readerText("下载进度"), NotificationManager.IMPORTANCE_LOW)
        )
    startForeground(notificationId, notification(this))
    wake =
      getSystemService(PowerManager::class.java)
        .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "manhuagui:downloads")
        .apply { setReferenceCounted(false) }
    instance = this
    refreshWake()
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int) = START_NOT_STICKY

  override fun onBind(intent: Intent?) = null

  override fun onTimeout(startId: Int, fgsType: Int) {
    timedOut = true
    stopSelf()
  }

  override fun onDestroy() {
    instance = null
    wake?.let { if (it.isHeld) it.release() }
    super.onDestroy()
  }
}
