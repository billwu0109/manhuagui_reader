package com.manhuagui.account

import okhttp3.Cookie
import okhttp3.HttpUrl.Companion.toHttpUrl
import org.junit.Assert.*
import org.junit.Test

class Site_Session_Test {
  private val session = Site_Session("www")
  private val shelf = "https://www.manhuagui.com/user/book/shelf".toHttpUrl()

  @Test
  fun verifyMembership() {
    assertEquals("expired", session.shelfStatus(302, "/user/login", ""))
    assertEquals("expired", session.shelfStatus(200, null, "<form id='loginform'>"))
    assertEquals("active", session.shelfStatus(200, null, "<a href='/user/center/exit'>退出</a>"))
    assertEquals("active", session.shelfStatus(200, null, "<div class='dy_content_li'>取消訂閱</div>"))
    assertEquals("unknown", session.shelfStatus(200, null, "<html>Please wait</html>"))
    assertEquals("unknown", session.shelfStatus(503, null, ""))
  }

  @Test
  fun isolateSitesAndRestoreOnlyPersistentCookies() {
    session.saveFromResponse(
      shelf,
      listOf(
        Cookie.parse(shelf, "temporary=1; Path=/")!!,
        Cookie.parse(
          shelf,
          "saved=2; Domain=manhuagui.com; Max-Age=3600; Path=/; Secure; HttpOnly",
        )!!,
      ),
    )
    assertEquals(2, session.loadForRequest(shelf).size)
    assertTrue(
      session.loadForRequest("https://tw.manhuagui.com/user/book/shelf".toHttpUrl()).isEmpty()
    )
    assertTrue(session.loadForRequest("http://www.manhuagui.com/".toHttpUrl()).isEmpty())
    val restored = Site_Session("www")
    restored.restore(session.persistentCookies())
    assertEquals("saved", restored.loadForRequest(shelf).single().name)
    restored.saveFromResponse(
      shelf,
      listOf(Cookie.parse(shelf, "saved=; Domain=manhuagui.com; Max-Age=0; Path=/")!!),
    )
    assertTrue(restored.loadForRequest(shelf).isEmpty())
  }

  @Test(expected = IllegalArgumentException::class)
  fun disallowOtherHosts() {
    Site_Session("other")
  }
}
