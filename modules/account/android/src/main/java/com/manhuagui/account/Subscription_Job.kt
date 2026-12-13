package com.manhuagui.account

import android.app.job.JobParameters
import android.app.job.JobService
import android.content.Context
import java.util.UUID
import java.util.concurrent.Executors
import java.util.concurrent.Future

class Subscription_Job : JobService() {
  private val tasks = mutableMapOf<Int, Future<*>>()

  override fun onStartJob(params: JobParameters): Boolean {
    tasks[params.jobId] =
      executor.submit {
        val settings = Reader_Alerts.preferences(this)
        val site = settings.getString("site", "www")!!
        checkShelf(this, site, true)
        if (!Thread.currentThread().isInterrupted) jobFinished(params, false)
      }
    return true
  }

  override fun onStopJob(params: JobParameters): Boolean {
    tasks.remove(params.jobId)?.cancel(true)
    return false
  }

  companion object {
    private val executor = Executors.newSingleThreadExecutor()

    fun checkNow(context: Context, site: String, complete: (String) -> Unit) {
      executor.execute { complete(checkShelf(context, site, false)) }
    }

    @Synchronized
    fun checkShelf(context: Context, site: String, scheduled: Boolean): String {
      require(site == "www" || site == "tw")
      val settings = Reader_Alerts.preferences(context)
      fun active() =
        !Thread.currentThread().isInterrupted &&
          settings.getString("site", "www") == site &&
          (!scheduled || settings.getInt("hours", 0) > 0)
      fun result(value: String): String {
        if (active())
          settings
            .edit()
            .putString("result", value)
            .putLong("checked", System.currentTimeMillis())
            .apply()
        return value
      }
      if (!active()) return "cancelled"
      try {
        val storage = Session_Storage(context, site)
        val saved = storage.read() ?: return result("guest")
        val session = Site_Session(site).apply { restore(saved) }
        val books = mutableListOf<Map<String, String>>()
        var number = 1
        var account: String? = null
        while (number > 0) {
          if (!active()) return "cancelled"
          val page = session.shelf(number, true)
          if (page.status != "active") return result(page.status)
          val username = session.profile?.username ?: return result("unknown")
          if (account != null && account != username) return result("unknown")
          account = username
          books.addAll(page.books)
          number = page.next
          if (number > 0) Thread.sleep(1600)
        }
        if (!active() || storage.read() != saved) return "cancelled"
        val id = UUID.nameUUIDFromBytes("$site/$account".toByteArray())
        val local = context.getSharedPreferences("subscription.check.$id", Context.MODE_PRIVATE)
        val previous = local.all.mapValues { it.value.toString() }
        val latest = Chapter_Changes.latest(books)
        val changes = Chapter_Changes.changes(previous, latest)
        val edit = local.edit().clear()
        for ((path, chapter) in latest) edit.putString(path, chapter)
        if (!edit.commit()) return result("unknown")
        if (changes.isNotEmpty()) {
          settings.edit().putLong("revision", System.currentTimeMillis()).apply()
          val summary =
            books
              .distinctBy { it["path"] }
              .filter { it["path"] in changes }
              .joinToString("\n", limit = 6, truncated = "…") {
                it["title"] + " · " + it["chapter"]
              }
          runCatching { Reader_Alerts.notify(context, "chapters", id.toString(), summary) }
        }
        return result("active")
      } catch (_: InterruptedException) {
        Thread.currentThread().interrupt()
        return "cancelled"
      } catch (_: Exception) {
        return result("unknown")
      }
    }
  }
}
