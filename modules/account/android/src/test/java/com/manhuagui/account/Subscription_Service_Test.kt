package com.manhuagui.account

import java.io.IOException
import okhttp3.FormBody
import org.jsoup.Jsoup
import org.junit.Assert.*
import org.junit.Test

class Subscription_Service_Test {
  private val origin = "https://tw.manhuagui.com"

  @Test
  fun addAndDeleteUseOfficialFormAndReadBack() {
    var subscribed = false
    val methods = mutableListOf<String>()
    val service =
      Subscription_Service(origin) { builder ->
        val request = builder.build()
        methods.add(request.method)
        assertEquals("tw.manhuagui.com", request.url.host)
        assertEquals("$origin/comic/123/", request.header("Referer"))
        assertEquals("/tools/submit_ajax.ashx", request.url.encodedPath)
        val action = request.url.queryParameter("action")
        if (request.method == "POST") {
          assertEquals(origin, request.header("Origin"))
          assertEquals("123", (request.body as FormBody).value(0))
          assertEquals(if (subscribed) "user_book_shelf_delete" else "user_book_shelf_add", action)
          subscribed = !subscribed
          """{"status":1}"""
        } else {
          assertEquals("user_book_shelf_check", action)
          assertEquals("123", request.url.queryParameter("book_id"))
          if (subscribed) """{"status":1}""" else """{"status":0}"""
        }
      }
    assertEquals("available", service.check("123"))
    assertEquals("subscribed", service.update("123", true))
    assertEquals("available", service.update("123", false))
    assertEquals(listOf("GET", "POST", "GET", "POST", "GET"), methods)
  }

  @Test
  fun ambiguousWriteIsNotRetried() {
    var requests = 0
    val service =
      Subscription_Service(origin) {
        requests++
        if (it.build().method == "POST") throw IOException("timeout")
        """{"status":"1"}"""
      }
    assertEquals("subscribed", service.update("123", true))
    assertEquals(2, requests)
  }

  @Test
  fun distinguishGuestAndErrors() {
    for ((message, state) in
      listOf(
        "对不起，用户尚未登录或已超时！" to "expired",
        "尚未登入" to "expired",
        "操作频繁" to "unknown",
        "尚未订阅" to "available",
      )) {
      val service = Subscription_Service(origin) { """{"status":0,"msg":"$message"}""" }
      assertEquals(state, service.check("123"))
    }
  }

  @Test(expected = IllegalArgumentException::class)
  fun rejectInvalidBook() {
    Subscription_Service(origin) { error("Unexpected request") }.update("1&other=3", false)
  }

  @Test
  fun readIdentityFromMemberCard() {
    val html =
      """<div class="avatar-box"><a class="img-box"><img src="//cf.mhgui.com/images/user-avatar.png"></a><h3>Reader &amp; Co.</h3></div><h3>Book title</h3>"""
    val member = Member_Profile.parse(Jsoup.parse(html), origin)!!
    assertEquals("Reader & Co.", member.username)
    assertEquals("https://cf.mhgui.com/images/user-avatar.png", member.avatar)
    assertEquals(
      "",
      Member_Profile.parse(Jsoup.parse(html.replace("cf.mhgui.com", "bad.example")), origin)!!
        .avatar,
    )
    assertNull(Member_Profile.parse(Jsoup.parse("<h3>Title</h3>"), origin))
  }
}
