package com.manhuagui.account

import java.io.IOException
import java.text.SimpleDateFormat
import java.util.Locale
import java.util.concurrent.Semaphore
import java.util.concurrent.TimeUnit
import okhttp3.Interceptor
import okhttp3.Response

// A shared lane for the two site names. Images have their own, independent lane.
internal class Request_Lane(
  private val spacing: Long,
  concurrency: Int,
  private val now: () -> Long = { System.currentTimeMillis() },
) {
  private val slots = Semaphore(concurrency, true)
  private var next = 0L
  private var until = 0L
  private var failures = 0

  @Synchronized fun remaining() = (until - now()).coerceAtLeast(0)

  @Synchronized
  fun record(code: Int, retryAfter: String? = null) {
    val limited = code == 429 || code == 403 || code == 503
    if (!limited && code != 0 && code < 500) {
      failures = 0
      return
    }
    failures = minOf(7, failures + 1)
    if (!limited && failures < 3) return
    val time = now()
    val retry =
      retryAfter?.trim()?.let { raw ->
        raw.toLongOrNull()?.coerceIn(0, (Long.MAX_VALUE - time) / 1000)?.times(1000)
          ?: runCatching {
              SimpleDateFormat("EEE, dd MMM yyyy HH:mm:ss zzz", Locale.US).parse(raw)!!.time - time
            }
            .getOrNull()
      } ?: 0L
    until = maxOf(until, time + maxOf(retry, if (limited) 60000L else 0L, 5000L shl (failures - 1)))
  }

  fun <T> run(cancelled: () -> Boolean, work: () -> T): T {
    try {
      while (!slots.tryAcquire(100, TimeUnit.MILLISECONDS)) if (cancelled())
        throw IOException("Cancelled")
      try {
        if (remaining() > 0) throw IOException("HTTP 429 (local cooldown)")
        val delay = next - now()
        if (delay > 0) Thread.sleep(minOf(delay, spacing))
        if (cancelled()) throw IOException("Cancelled")
        if (remaining() > 0) throw IOException("HTTP 429 (local cooldown)")
        if (spacing > 0) next = now() + spacing
        return work()
      } finally {
        slots.release()
      }
    } catch (e: InterruptedException) {
      throw java.io.InterruptedIOException()
    }
  }
}

internal class Traffic_Window {
  private data class Bucket(
    val second: Long,
    var requests: Int = 0,
    var hits: Int = 0,
    var errors: Int = 0,
  )

  private val buckets = java.util.ArrayDeque<Bucket>()

  private fun trim(second: Long) {
    while (buckets.isNotEmpty() && buckets.first.second <= second - 3600) buckets.removeFirst()
  }

  @Synchronized
  fun add(
    hit: Boolean = false,
    error: Boolean = false,
    second: Long = System.nanoTime() / 1000000000L,
  ) {
    trim(second)
    if (buckets.peekLast()?.second != second) buckets.addLast(Bucket(second))
    val bucket = buckets.last
    if (hit) bucket.hits++ else bucket.requests++
    if (error) bucket.errors++
  }

  @Synchronized
  fun totals(second: Long = System.nanoTime() / 1000000000L): Map<String, Int> {
    trim(second)
    return mapOf(
      "minute" to buckets.sumOf { if (it.second > second - 60) it.requests else 0 },
      "hour" to buckets.sumOf { it.requests },
      "hits" to buckets.sumOf { it.hits },
      "errors" to buckets.sumOf { it.errors },
    )
  }
}

object Network_Policy : Interceptor {
  private val main = Request_Lane(900, 1)
  private val images = Request_Lane(0, 2)
  private val counters =
    listOf("www.manhuagui.com", "tw.manhuagui.com", "us.hamreus.com").associateWith {
      Traffic_Window()
    }

  private fun lane(host: String) = if (host == "us.hamreus.com") images else main

  fun hit(host: String) {
    counters[host]?.add(hit = true)
  }

  fun snapshot() =
    counters.map { (host, counter) ->
      counter.totals() + mapOf("host" to host, "cooldown" to (lane(host).remaining() + 999) / 1000)
    }

  override fun intercept(chain: Interceptor.Chain): Response {
    val request = chain.request()
    val host = request.url.host
    val counter = counters[host] ?: throw IOException("Invalid host")
    val queue = lane(host)
    return queue.run({ chain.call().isCanceled() }) {
      val response =
        try {
          val result = chain.proceed(request)
          // Keep the main-site slot until the bounded text response has been read.
          if (queue === main && result.isSuccessful)
            try {
              if (result.body?.source()?.request(4L * 1024 * 1024 + 1) == true)
                throw IOException("Page too large")
            } catch (e: IOException) {
              result.close()
              throw e
            }
          result
        } catch (e: IOException) {
          val failed = !chain.call().isCanceled()
          counter.add(error = failed)
          if (failed) queue.record(0)
          throw e
        }
      if (response.cacheResponse != null && response.networkResponse == null) {
        counter.add(hit = true)
        return@run response
      }
      counter.add(error = response.code >= 400)
      queue.record(response.code, response.header("Retry-After"))
      response
    }
  }
}
