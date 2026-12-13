package com.manhuagui.account

import android.app.*
import android.app.job.JobInfo
import android.app.job.JobScheduler
import android.content.ComponentName
import android.content.Context
import android.os.Build
import java.util.concurrent.TimeUnit
import org.json.JSONObject

internal object Reader_Alerts {
  const val periodic = 8714
  const val initial = 8715

  fun preferences(context: Context) =
    context.getSharedPreferences("reader.alerts", Context.MODE_PRIVATE)

  fun text(context: Context, key: String) = preferences(context).getString("text.$key", key) ?: key

  fun schedule(context: Context, reset: Boolean) {
    val settings = preferences(context)
    val manager = context.getSystemService(JobScheduler::class.java)
    val hours = settings.getInt("hours", 0)
    if (hours == 0) {
      manager.cancel(periodic)
      manager.cancel(initial)
      return
    }
    if (!reset && manager.getPendingJob(periodic) != null) return
    fun job(id: Int) =
      JobInfo.Builder(id, ComponentName(context, Subscription_Job::class.java))
        .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
    check(
      manager.schedule(
        job(periodic)
          .setPeriodic(TimeUnit.HOURS.toMillis(hours.toLong()))
          .setPersisted(true)
          .build()
      ) == JobScheduler.RESULT_SUCCESS
    )
    if (reset) manager.schedule(job(initial).setMinimumLatency(1000).build())
  }

  @Synchronized
  fun configure(context: Context, site: String, changes: String): String {
    require(site == "tw" || site == "www")
    val input = JSONObject(changes)
    val settings = preferences(context)
    val old = settings.getInt("hours", 0)
    val hours = input.optInt("hours", old)
    require(hours in listOf(0, 1, 3, 6, 12, 24))
    val changed = site != settings.getString("site", "www") || hours != old
    val edit = settings.edit().putString("site", site).putInt("hours", hours)
    for (key in listOf("chapters", "complete", "failed")) if (input.has(key))
      edit.putBoolean(key, input.getBoolean(key))
    if (input.has("language")) edit.putString("language", input.getString("language"))
    input.optJSONObject("strings")?.let { strings ->
      for (key in strings.keys()) edit.putString("text.$key", strings.getString(key))
    }
    if (changed) edit.remove("checked").remove("result")
    edit.apply()
    schedule(context, changed)
    val manager = context.getSystemService(NotificationManager::class.java)
    return JSONObject()
      .put("hours", hours)
      .put("chapters", settings.getBoolean("chapters", true))
      .put("complete", settings.getBoolean("complete", true))
      .put("failed", settings.getBoolean("failed", true))
      .put("allowed", manager.areNotificationsEnabled())
      .put(
        "language",
        settings.getString(
          "language",
          Initial_Language.choose(
            android.content.res.Resources.getSystem().configuration.locales[0]
          ),
        ),
      )
      .put("checked", settings.getLong("checked", 0L))
      .put("result", settings.getString("result", ""))
      .put("revision", settings.getLong("revision", 0L))
      .toString()
  }

  fun notify(context: Context, kind: String, key: String, body: String) {
    if (!preferences(context).getBoolean(kind, true)) return
    val manager = context.getSystemService(NotificationManager::class.java)
    if (!manager.areNotificationsEnabled()) return
    val title =
      text(
        context,
        when (kind) {
          "complete" -> "下载完成"
          "failed" -> "下载失败"
          else -> "订阅漫画有新章节"
        },
      )
    val channel = "reader.$kind"
    val builder =
      if (Build.VERSION.SDK_INT >= 26) {
        manager.createNotificationChannel(
          NotificationChannel(channel, title, NotificationManager.IMPORTANCE_DEFAULT)
        )
        Notification.Builder(context, channel)
      } else Notification.Builder(context)
    context.packageManager.getLaunchIntentForPackage(context.packageName)?.let {
      builder.setContentIntent(
        PendingIntent.getActivity(
          context,
          0,
          it,
          PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )
      )
    }
    val icon =
      when (kind) {
        "complete" -> android.R.drawable.stat_sys_download_done
        "failed" -> android.R.drawable.stat_notify_error
        else -> android.R.drawable.stat_notify_more
      }
    manager.notify(
      key,
      if (kind == "chapters") 782 else 783,
      builder
        .setSmallIcon(icon)
        .setContentTitle(title)
        .setContentText(body)
        .setStyle(Notification.BigTextStyle().bigText(body))
        .setVisibility(Notification.VISIBILITY_PRIVATE)
        .setAutoCancel(true)
        .build(),
    )
  }
}
