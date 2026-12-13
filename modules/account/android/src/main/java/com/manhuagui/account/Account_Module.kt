package com.manhuagui.account

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.json.JSONObject

class Account_Module : Module() {
  private val pages = Public_Pages()
  private val sessions = mutableMapOf<String, Site_Session>()
  private val remembered = mutableSetOf<String>()

  private fun shelfId(site: String) =
    sessions[site]?.profile?.username?.let { name ->
      java.util.UUID.nameUUIDFromBytes("$site/$name".toByteArray()).toString()
    }

  private fun additions(site: String) =
    shelfId(site)?.let { account ->
      appContext.reactContext?.getSharedPreferences(
        "shelf.$account",
        android.content.Context.MODE_PRIVATE,
      )
    }

  override fun definition() = ModuleDefinition {
    Name("ManhuaguiAccount")
    OnDestroy { pages.close() }
    AsyncFunction("publicPage") {
      key: String,
      url: String,
      agent: String,
      promise: expo.modules.kotlin.Promise ->
      pages.read(key, url, agent, promise)
    }
    AsyncFunction("cancelPage") { key: String -> pages.cancel(key) }
    AsyncFunction("networkStats") { Network_Policy.snapshot() }
    AsyncFunction("cacheHit") { host: String -> Network_Policy.hit(host) }
    AsyncFunction("alerts") { site: String, changes: String ->
      Reader_Alerts.configure(requireNotNull(appContext.reactContext), site, changes)
    }
    AsyncFunction("checkUpdates") { site: String, promise: expo.modules.kotlin.Promise ->
      val context = requireNotNull(appContext.reactContext).applicationContext
      require(site == "www" || site == "tw")
      Subscription_Job.checkNow(context, site) { result -> promise.resolve(result) }
      Unit
    }
    AsyncFunction("downloadResult") { success: Boolean, key: String, body: String ->
      Reader_Alerts.notify(
        requireNotNull(appContext.reactContext),
        if (success) "complete" else "failed",
        key,
        body,
      )
    }
    AsyncFunction("profile") { site: String ->
      operate(site) { storage ->
        val status = readShelf(site, storage, 1, false, true).status
        if (status != "active") status
        else {
          val profile = sessions[site]?.profile
          JSONObject()
            .put("username", profile?.username.orEmpty())
            .put("avatar", profile?.avatar.orEmpty())
            .toString()
        }
      }
    }
    AsyncFunction("reactToBook") { site: String, id: String, comment: String?, stars: Int ->
      operate(site) { storage ->
        val session = restore(site, storage) ?: Site_Session(site)
        session.reactToBook(id, comment, stars)
      }
    }
    AsyncFunction("postComment") { site: String, id: String, content: String, parent: String ->
      operate(site) { storage ->
        val session = restore(site, storage) ?: return@operate "guest"
        val status = session.checkShelf()
        if (status == "expired") forget(site, storage)
        if (status != "active") return@operate status
        session.postComment(id, content, parent)
      }
    }
    AsyncFunction("subscription") { site: String, id: String, desired: Boolean? ->
      operate(site) { storage ->
        val session = restore(site, storage) ?: return@operate "guest"
        if (desired != null && session.profile == null) session.shelf(1, false, true)
        val status = session.subscription(id, desired)
        if (status == "expired") forget(site, storage)
        else if (status != "unknown") {
          sessions[site] = session
          if (desired == true && status == "subscribed")
            additions(site)?.edit()?.putLong("/comic/$id/", System.currentTimeMillis())?.apply()
          if (desired == false && status == "available")
            additions(site)?.edit()?.remove("/comic/$id/")?.apply()
          if (site in remembered) storage.save(session.persistentCookies())
        }
        status
      }
    }
    AsyncFunction("removeFromShelf") { site: String, owner: String, id: String ->
      operate(site) { storage ->
        val session = sessions[site] ?: return@operate "guest"
        if (owner.isBlank() || shelfId(site) != owner) return@operate "unknown"
        val status = session.subscription(id, false)
        if (status == "expired") forget(site, storage)
        if (status == "available") additions(site)?.edit()?.remove("/comic/$id/")?.apply()
        status
      }
    }
    AsyncFunction("subscriptions") { site: String, page: Int, refresh: Boolean ->
      operate(site) { storage ->
        val result = readShelf(site, storage, page, refresh)
        if (result.status != "active") result.status
        else {
          val dates = additions(site)
          val books =
            result.books.map { book ->
              book + ("addedAt" to (dates?.getLong(book.getValue("path"), 0L) ?: 0L))
            }
          JSONObject()
            .put("shelfId", shelfId(site).orEmpty())
            .put("books", org.json.JSONArray(books))
            .put("next", result.next)
            .toString()
        }
      }
    }
    AsyncFunction("login") { site: String, username: String, password: String, remember: Boolean ->
      operate(site) { storage ->
        if (username.isBlank() || password.isEmpty()) return@operate "rejected"
        val session = Site_Session(site)
        val response = JSONObject(session.submit(username, password, remember))
        if (response.optInt("status", -1) != 1)
          return@operate when {
            !response.has("status") -> "unknown"
            response.optString("msg").contains("验证") || response.optString("msg").contains("驗證") ->
              "verification"
            else -> "rejected"
          }
        if (session.checkShelf() != "active") return@operate "unknown"
        forget(site, storage)
        sessions[site] = session
        if (remember) {
          val data = session.persistentCookies()
          if (data.isEmpty() || runCatching { storage.save(data) }.isFailure)
            return@operate "temporary"
          remembered.add(site)
          appContext.reactContext?.let { context ->
            if (Reader_Alerts.preferences(context).getString("site", "www") == site)
              runCatching { Reader_Alerts.schedule(context, true) }
          }
        }
        "active"
      }
    }
    AsyncFunction("logout") { site: String ->
      operate(site) { storage ->
        forget(site, storage)
        "guest"
      }
    }
  }

  private fun restore(site: String, storage: Session_Storage): Site_Session? {
    sessions[site]?.let {
      return it
    }
    val saved = storage.read() ?: return null
    remembered.add(site)
    return Site_Session(site).apply { restore(saved) }
  }

  private fun readShelf(
    site: String,
    storage: Session_Storage,
    page: Int,
    refresh: Boolean,
    verifyOnly: Boolean = false,
  ): Shelf_Page {
    val session = restore(site, storage) ?: return Shelf_Page("guest")
    val result = session.shelf(page, refresh, verifyOnly)
    when (result.status) {
      "expired" -> forget(site, storage)
      "active" -> {
        sessions[site] = session
        if (site in remembered) storage.save(session.persistentCookies())
      }
    }
    return result
  }

  private fun forget(site: String, storage: Session_Storage) {
    storage.clear()
    sessions.remove(site)
    remembered.remove(site)
  }

  @Synchronized
  private fun operate(site: String, action: (Session_Storage) -> String): String {
    return try {
      require(site == "www" || site == "tw")
      action(Session_Storage(requireNotNull(appContext.reactContext), site))
    } catch (_: Exception) {
      "unknown"
    }
  }
}
