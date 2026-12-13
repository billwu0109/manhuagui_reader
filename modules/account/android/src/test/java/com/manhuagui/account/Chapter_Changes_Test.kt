package com.manhuagui.account

import org.junit.Assert.*
import org.junit.Test

class Chapter_Changes_Test {
  @Test
  fun firstCheckAndNewSubscriptionsAreSilent() {
    val first = mapOf("/comic/1/" to "/comic/1/10.html")
    assertTrue(Chapter_Changes.changes(emptyMap(), first).isEmpty())
    assertTrue(Chapter_Changes.changes(first, first + ("/comic/2/" to "/comic/2/7.html")).isEmpty())
  }

  @Test
  fun changedPathsNotifyOnceAndInvalidPathsAreIgnored() {
    val first = mapOf("/comic/1/" to "/comic/1/10.html")
    val next =
      Chapter_Changes.latest(
        listOf(
          mapOf("path" to "/comic/1/", "latestPath" to "/comic/1/11.html"),
          mapOf("path" to "/comic/2/", "latestPath" to "/comic/1/11.html"),
        )
      )
    assertEquals(setOf("/comic/1/"), Chapter_Changes.changes(first, next))
    assertTrue(Chapter_Changes.changes(next, next).isEmpty())
  }
}
