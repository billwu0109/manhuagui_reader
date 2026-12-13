package com.manhuagui.account

import org.junit.Assert.*
import org.junit.Test

class Shelf_Page_Test {
  private val row =
    """<div class="dy_content_li"><a href="/comic/123/"><img src="//cf.mhgui.com/cpic/s/123.jpg"></a>
 <h3><a href="/comic/123/">测试 &amp; 标题</a></h3>
 <em><a href="/comic/123/45.html">第45话</a></em><em>2026-09-03</em><em><a href="/comic/123/2.html">第2话</a></em>
 <a href="/comic/123/">开始阅读</a><a href="javascript:;">取消订阅</a></div>"""

  @Test
  fun readOnlyShelfUsesLatestAndNotRemoteHistory() {
    val parsed =
      Shelf_Page.parse("""<a>订阅(25)</a>$row$row 共34记录<a href="/user/book/shelf/2">下一页»</a>""", 1)
    assertEquals("active", parsed.status)
    assertEquals(2, parsed.next)
    val book = parsed.books.single()
    assertEquals("测试 & 标题", book["title"])
    assertEquals("2026-09-03", book["updated"])
    assertEquals("第45话", book["chapter"])
    assertEquals("/comic/123/45.html", book["latestPath"])
    assertEquals(
      "",
      Shelf_Page.parse(row.replace("45.html", "../45.html"), 1).books.single()["latestPath"],
    )
    assertEquals("https://cf.mhgui.com/cpic/s/123.jpg", book["cover"])
    assertEquals(0, Shelf_Page.parse(row, 2).next)
  }

  @Test
  fun emptyAndFailedAreDifferent() {
    assertEquals("active", Shelf_Page.parse("共0記錄", 1).status)
    assertEquals("unknown", Shelf_Page.parse("<html>error</html>", 1).status)
    assertEquals(
      "unknown",
      Shelf_Page.parse(row.replace("/comic/123/", "/user/center/exit"), 1).status,
    )
  }

  @Test
  fun refusesForeignPageAndImage() {
    assertEquals(
      "unknown",
      Shelf_Page.parse(row + """<a href="https://example.com/">下一頁</a>""", 1).status,
    )
    assertEquals(
      "",
      Shelf_Page.parse(row.replace("cf.mhgui.com", "other.example"), 1).books.single()["cover"],
    )
  }
}
