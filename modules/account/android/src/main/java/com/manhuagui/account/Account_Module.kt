package com.manhuagui.account

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.json.JSONObject

class Account_Module : Module() {
  private val sessions = mutableMapOf<String, Site_Session>()
  private val remembered = mutableSetOf<String>()

  override fun definition() = ModuleDefinition {
    Name("ManhuaguiAccount")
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
    AsyncFunction("subscription") { site: String, id: String, desired: Boolean? ->
      operate(site) { storage ->
        val session = restore(site, storage) ?: return@operate "guest"
        val status = session.subscription(id, desired)
        if (status == "expired") forget(site, storage)
        else if (status != "unknown") {
          sessions[site] = session
          if (site in remembered) storage.save(session.persistentCookies())
        }
        status
      }
    }
    AsyncFunction("subscriptions") { site: String, page: Int, refresh: Boolean ->
      operate(site) { storage ->
        val result = readShelf(site, storage, page, refresh)
        if (result.status != "active") result.status
        else
          JSONObject()
            .put("books", org.json.JSONArray(result.books))
            .put("next", result.next)
            .toString()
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
