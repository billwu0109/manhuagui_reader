package com.manhuagui.reader

import android.content.Context
import java.io.File
import okhttp3.Cache
import okhttp3.OkHttpClient

internal object Reader_Cache {
  private var shared: OkHttpClient? = null

  private fun settings(context: Context) =
    context.getSharedPreferences("reader.downloads", Context.MODE_PRIVATE)

  fun wifiOnly(context: Context) = settings(context).getBoolean("wifi", false)

  fun limit(context: Context) = settings(context).getInt("limit", 128)

  @Synchronized
  fun client(context: Context): OkHttpClient {
    return shared
      ?: OkHttpClient.Builder()
        .retryOnConnectionFailure(false)
        .addInterceptor(com.manhuagui.account.Network_Policy)
        .cache(Cache(File(context.cacheDir, "reader-pages"), limit(context) * 1024L * 1024))
        .followRedirects(false)
        .build()
        .also { shared = it }
  }

  @Synchronized
  fun configure(context: Context, wifi: Boolean, megabytes: Int, clear: Boolean): Double {
    require(megabytes in listOf(64, 128, 256, 512))
    if (megabytes != limit(context)) {
      shared?.cache?.close()
      shared = null
    }
    settings(context).edit().putBoolean("wifi", wifi).putInt("limit", megabytes).apply()
    val cache = requireNotNull(client(context).cache)
    if (clear) cache.evictAll()
    cache.flush()
    return cache.size().toDouble()
  }
}
