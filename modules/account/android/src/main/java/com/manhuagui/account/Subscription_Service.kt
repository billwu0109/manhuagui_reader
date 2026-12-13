package com.manhuagui.account

import java.io.IOException
import okhttp3.FormBody
import okhttp3.Request
import org.json.JSONObject

class Subscription_Service(
  private val origin: String,
  private val send: (Request.Builder) -> String,
) {
  private fun request(id: String, action: String): Request.Builder {
    require(id.matches(Regex("[1-9][0-9]{0,9}")))
    return Request.Builder()
      .url("$origin/tools/submit_ajax.ashx?action=user_book_shelf_$action")
      .header("Referer", "$origin/comic/$id/")
      .header("X-Requested-With", "XMLHttpRequest")
  }

  fun check(id: String): String {
    val builder = request(id, "check")
    val url = builder.build().url.newBuilder().addQueryParameter("book_id", id).build()
    val response = JSONObject(send(builder.url(url)))
    val message = response.optString("msg")
    if (Regex("登录|登錄|登入|超时|超時").containsMatchIn(message)) return "expired"
    return when (response.optInt("status", -1)) {
      1 -> "subscribed"
      0 -> if (Regex("错误|錯誤|失败|失敗|频繁|頻繁|异常|異常").containsMatchIn(message)) "unknown" else "available"
      else -> "unknown"
    }
  }

  fun update(id: String, subscribe: Boolean): String {
    val request =
      request(id, if (subscribe) "add" else "delete")
        .header("Origin", origin)
        .post(FormBody.Builder().add("book_id", id).build())
    // A timeout can happen after the server has committed. Only repeat the read.
    try {
      send(request)
    } catch (_: IOException) {}
    return check(id)
  }
}
