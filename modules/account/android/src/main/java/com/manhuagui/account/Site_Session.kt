package com.manhuagui.account

import java.util.concurrent.TimeUnit
import okhttp3.*
import okhttp3.HttpUrl.Companion.toHttpUrl

class Site_Session(site: String) : CookieJar {
  init {
    require(site == "www" || site == "tw")
  }

  val origin = "https://$site.manhuagui.com"
  private val base = origin.toHttpUrl()
  private val cookies = mutableListOf<Cookie>()
  private val client =
    OkHttpClient.Builder()
      .addInterceptor(Network_Policy)
      .cookieJar(this)
      .followRedirects(false)
      .retryOnConnectionFailure(false)
      .callTimeout(20, TimeUnit.SECONDS)
      .build()

  override fun saveFromResponse(url: HttpUrl, cookies: List<Cookie>) {
    if (url.host != base.host || !url.isHttps) return
    for (cookie in cookies) {
      this.cookies.removeAll {
        it.name == cookie.name && it.domain == cookie.domain && it.path == cookie.path
      }
      if (cookie.expiresAt > System.currentTimeMillis()) this.cookies.add(cookie)
    }
  }

  override fun loadForRequest(url: HttpUrl): List<Cookie> {
    if (url.host != base.host || !url.isHttps) return emptyList()
    return cookies
      .filter { it.matches(url) && it.expiresAt > System.currentTimeMillis() }
      .sortedByDescending { it.path.length }
  }

  fun persistentCookies() =
    cookies.filter { it.persistent && it.expiresAt > System.currentTimeMillis() }.joinToString("\n")

  fun restore(data: String) =
    saveFromResponse(base, data.lines().mapNotNull { Cookie.parse(base, it) })

  fun reactionRequest(id: String, comment: String?, stars: Int): Request.Builder {
    require(id.matches(Regex("[0-9]+")))
    val path =
      if (comment != null) {
        require(comment.matches(Regex("[0-9]+")) && stars == 0)
        "/tools/submit_ajax.ashx?action=comment_support&comment_id=$comment"
      } else {
        require(stars in 1..5)
        "/tools/vote.ashx?act=vote&bid=$id&s=$stars"
      }
    return Request.Builder()
      .url(origin + path)
      .header("Referer", "$origin/comic/$id/")
      .header("X-Requested-With", "XMLHttpRequest")
      .header("Cache-Control", "no-store")
  }

  fun reactToBook(id: String, comment: String?, stars: Int): String =
    execute(reactionRequest(id, comment, stars)).use {
      if (it.isSuccessful) it.peekBody(65536).string() else "unknown"
    }

  fun commentRequest(id: String, content: String, parent: String): Request.Builder {
    require(id.matches(Regex("[0-9]+")) && parent.matches(Regex("[0-9]+")))
    require(java.net.URLDecoder.decode(content, "UTF-8").trim().length in 1..1000)
    // The website applies encodeURIComponent before form encoding.
    val form =
      FormBody.Builder()
        .add("book_id", id)
        .add("txtContent", content)
        .add("to_comment_id", parent)
        .build()
    return Request.Builder()
      .url("$origin/tools/submit_ajax.ashx?action=comment_add")
      .header("Origin", origin)
      .header("Referer", "$origin/comic/$id/")
      .header("X-Requested-With", "XMLHttpRequest")
      .post(form)
  }

  fun postComment(id: String, content: String, parent: String): String =
    execute(commentRequest(id, content, parent)).use {
      if (it.isSuccessful) it.peekBody(65536).string() else "unknown"
    }

  fun submit(username: String, password: String, remember: Boolean): String {
    val form =
      FormBody.Builder()
        .add("txtUserName", username)
        .add("txtPassword", password)
        .add("chkRemember", if (remember) "checked" else "")
        .build()
    val request =
      Request.Builder()
        .url("$origin/tools/submit_ajax.ashx?action=user_login")
        .header("Origin", origin)
        .header("Referer", "$origin/user/login")
        .header("X-Requested-With", "XMLHttpRequest")
        .post(form)
    return execute(request).use { if (it.isSuccessful) it.peekBody(65536).string() else "" }
  }

  var profile: Member_Profile? = null
    private set

  private val subscriptions =
    Subscription_Service(origin) { request ->
      execute(request).use {
        if (!it.isSuccessful) throw java.io.IOException()
        it.peekBody(65536).string()
      }
    }

  private val checked = linkedMapOf<String, Pair<Long, String>>()

  fun subscription(id: String, desired: Boolean?): String {
    val cached = checked.remove(id)
    if (
      desired == null &&
        cached != null &&
        System.nanoTime() - cached.first < TimeUnit.SECONDS.toNanos(30)
    ) {
      checked[id] = cached
      Network_Policy.hit(base.host)
      return cached.second
    }
    if (desired != null) firstPage = null
    val status = if (desired == null) subscriptions.check(id) else subscriptions.update(id, desired)
    if (status == "available" || status == "subscribed") {
      if (checked.size >= 128) checked.remove(checked.keys.first())
      checked[id] = System.nanoTime() to status
    }
    return status
  }

  private var firstPage: Pair<Long, Shelf_Page>? = null

  fun checkShelf(): String = shelf(1, true, true).status

  fun shelf(page: Int, refresh: Boolean, verifyOnly: Boolean = false): Shelf_Page {
    require(page in 1..10000)
    if (refresh) checked.clear()
    if (page == 1 && !refresh)
      firstPage?.let {
        if (System.nanoTime() - it.first < TimeUnit.SECONDS.toNanos(60)) {
          Network_Policy.hit(base.host)
          return it.second
        }
      }
    if (page == 1) firstPage = null
    val suffix = if (page == 1) "" else "/$page"
    val request = Request.Builder().url("$origin/user/book/shelf$suffix")
    return execute(request).use {
      val html = if (it.isSuccessful) it.peekBody(1048576).string() else ""
      val status = shelfStatus(it.code, it.header("Location"), html)
      if (status != "active") return Shelf_Page(status)
      val document = org.jsoup.Jsoup.parse(html)
      profile = Member_Profile.parse(document, origin)
      val parsed = Shelf_Page.parse(document, page)
      if (page == 1 && parsed.status == "active") firstPage = System.nanoTime() to parsed
      if (verifyOnly) Shelf_Page(status) else parsed
    }
  }

  private fun execute(request: Request.Builder) =
    client
      .newCall(request.header("User-Agent", "ManhuaguiReader/0.2.0 (Unofficial)").build())
      .execute()

  fun shelfStatus(code: Int, location: String?, html: String): String {
    if (code in 300..399 && location?.let { base.resolve(it)?.encodedPath } == "/user/login")
      return "expired"
    if (code != 200) return "unknown"
    if (
      Regex("""<form\b[^>]*\bid=["']loginform["']""", RegexOption.IGNORE_CASE).containsMatchIn(html)
    )
      return "expired"
    return if (
      Regex("""href=["'](?:https?://(?:www|tw)\.manhuagui\.com)?/user/center/exit["']""")
        .containsMatchIn(html) ||
        html.contains("dy_content_li") && (html.contains("取消订阅") || html.contains("取消訂閱"))
    )
      "active"
    else "unknown"
  }
}
