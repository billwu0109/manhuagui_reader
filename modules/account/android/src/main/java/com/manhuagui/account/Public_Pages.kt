package com.manhuagui.account

import expo.modules.kotlin.Promise
import java.io.IOException
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.TimeUnit
import okhttp3.*

/** Public reads never share the authenticated cookie jar. */
internal class Public_Pages {
  private val calls = ConcurrentHashMap<String, Call>()
  private val client =
    OkHttpClient.Builder()
      .addInterceptor(Network_Policy)
      .followRedirects(false)
      .retryOnConnectionFailure(false)
      .callTimeout(18, TimeUnit.SECONDS)
      .build()

  fun cancel(key: String) {
    calls.remove(key)?.cancel()
  }

  fun close() {
    client.dispatcher.cancelAll()
  }

  fun read(key: String, url: String, agent: String, promise: Promise) {
    val request = Request.Builder().url(url).header("User-Agent", agent).build()
    require(
      request.url.isHttps &&
        request.url.port == 443 &&
        request.url.host in setOf("www.manhuagui.com", "tw.manhuagui.com")
    )
    val call = client.newCall(request)
    calls[key] = call
    call.enqueue(
      object : Callback {
        override fun onFailure(call: Call, e: IOException) {
          calls.remove(key, call)
          promise.reject("NETWORK", "网络异常", e)
        }

        override fun onResponse(call: Call, response: Response) {
          try {
            response.use {
              val body = it.body
              val text =
                if (it.isSuccessful && body != null) {
                  if (body.source().request(4L * 1024 * 1024 + 1)) throw IOException()
                  body.string()
                } else ""
              promise.resolve(
                mapOf(
                  "status" to it.code,
                  "body" to text,
                  "cacheable" to
                    (!it.cacheControl.noStore &&
                      !it.cacheControl.noCache &&
                      it.cacheControl.maxAgeSeconds != 0),
                )
              )
            }
          } catch (e: Exception) {
            promise.reject("NETWORK", "网络异常", e)
          } finally {
            calls.remove(key, call)
          }
        }
      }
    )
  }
}
