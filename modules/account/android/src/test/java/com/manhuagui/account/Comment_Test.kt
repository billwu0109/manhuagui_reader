package com.manhuagui.account

import okhttp3.FormBody
import org.junit.Assert.*
import org.junit.Test

class Comment_Test {
  @Test
  fun preparesWebsiteFormWithoutSending() {
    val request = Site_Session("tw").commentRequest("22942", "%E5%A5%BD%20%26", "52").build()
    assertEquals("POST", request.method)
    assertEquals("https://tw.manhuagui.com/comic/22942/", request.header("Referer"))
    assertEquals("comment_add", request.url.queryParameter("action"))
    val form = request.body as FormBody
    assertEquals("22942", form.value(0))
    assertEquals("%25E5%25A5%25BD%2520%2526", form.encodedValue(1))
    assertEquals("52", form.value(2))
  }

  @Test
  fun rejectsInvalidDrafts() {
    val session = Site_Session("www")
    for (text in listOf("%20", "", "a".repeat(1001))) {
      assertTrue(runCatching { session.commentRequest("42", text, "0") }.isFailure)
    }
    assertTrue(runCatching { session.commentRequest("42", "ok", "abc") }.isFailure)
  }

  @Test
  fun ratingAndLikesUseDistinctActionsWithoutSending() {
    val session = Site_Session("www")
    val vote = session.reactionRequest("123", null, 5).build()
    assertEquals(
      "https://www.manhuagui.com/tools/vote.ashx?act=vote&bid=123&s=5",
      vote.url.toString(),
    )
    val like = session.reactionRequest("123", "456", 0).build()
    assertEquals("comment_support", like.url.queryParameter("action"))
    assertEquals("456", like.url.queryParameter("comment_id"))
    assertTrue(runCatching { session.reactionRequest("123", null, 6) }.isFailure)
    assertTrue(runCatching { session.reactionRequest("123", "1&other", 0) }.isFailure)
  }
}
