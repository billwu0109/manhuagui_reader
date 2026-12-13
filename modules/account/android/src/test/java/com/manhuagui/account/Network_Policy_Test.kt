package com.manhuagui.account

import java.io.IOException
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import kotlin.concurrent.thread
import okhttp3.*
import okhttp3.ResponseBody.Companion.toResponseBody
import org.junit.Assert.*
import org.junit.Test

class Network_Policy_Test {
  @Test
  fun retryAfterAndCooldown() {
    var time = 0L
    val lane = Request_Lane(0, 1) { time }
    lane.record(429, "125")
    assertEquals(125000L, lane.remaining())
    assertThrows(IOException::class.java) { lane.run({ false }) { fail() } }
    time = 125000L
    lane.run({ false }) { lane.record(200) }
    lane.record(503, "Thu, 01 Jan 1970 00:05:00 GMT")
    assertEquals(175000L, lane.remaining())
    time = 300000L
    lane.record(403)
    assertTrue(lane.remaining() >= 60000)
  }

  @Test
  fun failuresBackOffAndReset() {
    var time = 0L
    val lane = Request_Lane(0, 1) { time }
    repeat(2) { lane.record(0) }
    assertEquals(0L, lane.remaining())
    lane.record(500)
    val first = lane.remaining()
    assertTrue(first > 0)
    time += first
    lane.record(0)
    assertTrue(lane.remaining() > first)
    time += lane.remaining()
    lane.record(200)
    lane.record(0)
    assertEquals(0L, lane.remaining())
    assertThrows(IOException::class.java) { lane.run({ true }) { fail() } }
    lane.run({ false }) { assertTrue(true) }
  }

  @Test
  fun waitingRequestHonorsNewBlock() {
    val lane = Request_Lane(0, 1)
    val started = CountDownLatch(1)
    val done = CountDownLatch(1)
    lane.run({ false }) {
      thread {
        started.countDown()
        try {
          lane.run({ false }) { fail() }
        } catch (e: IOException) {
          done.countDown()
        }
      }
      assertTrue(started.await(2, TimeUnit.SECONDS))
      lane.record(429)
    }
    assertTrue(done.await(2, TimeUnit.SECONDS))
  }

  @Test
  fun rollingCounts() {
    val traffic = Traffic_Window()
    traffic.add(second = 0)
    traffic.add(hit = true, second = 1)
    traffic.add(error = true, second = 59)
    assertEquals(mapOf("minute" to 1, "hour" to 2, "hits" to 1, "errors" to 1), traffic.totals(60))
    assertEquals(1, traffic.totals(3600)["hour"])
    assertTrue(traffic.totals(3660).values.all { it == 0 })
  }

  @Test
  fun syntheticResponseUsesNoNetwork() {
    val client =
      OkHttpClient.Builder()
        .dns(object : Dns {
          override fun lookup(hostname: String): Nothing =
            throw AssertionError("Unit tests must not resolve hosts")
        })
        .addInterceptor(Network_Policy)
        .addInterceptor { chain ->
          Response.Builder()
            .request(chain.request())
            .protocol(Protocol.HTTP_1_1)
            .code(200)
            .message("OK")
            .body("ok".toResponseBody())
            .build()
        }
        .build()
    val req = Request.Builder().url("https://tw.manhuagui.com/").build()
    client.newCall(req).execute().use { assertEquals("ok", it.body!!.string()) }
    assertEquals(1, Network_Policy.snapshot().first { it["host"] == "tw.manhuagui.com" }["hour"])
  }
}
