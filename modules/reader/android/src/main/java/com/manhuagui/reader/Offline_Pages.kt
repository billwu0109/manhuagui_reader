package com.manhuagui.reader

import android.content.Context
import android.graphics.BitmapFactory
import android.net.*
import java.io.File
import java.util.concurrent.TimeUnit
import okhttp3.OkHttpClient
import okhttp3.Request

internal object Offline_Pages {
  private val client =
    OkHttpClient.Builder()
      .addInterceptor(com.manhuagui.account.Network_Policy)
      .followRedirects(false)
      .retryOnConnectionFailure(false)
      .callTimeout(30, TimeUnit.SECONDS)
      .build()
  private const val limit = 20L * 1024 * 1024

  private fun wifi(context: Context): Network? {
    val manager = context.getSystemService(ConnectivityManager::class.java)
    val network = manager.activeNetwork ?: return null
    val capabilities = manager.getNetworkCapabilities(network) ?: return null
    return network.takeIf {
      capabilities.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) &&
        !capabilities.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR) &&
        capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)
    }
  }

  fun allowed(context: Context) = !Reader_Cache.wifiOnly(context) || wifi(context) != null

  // Bind both name resolution and sockets so a Wi-Fi loss cannot move a transfer to mobile data.
  private fun transport(context: Context): OkHttpClient {
    if (!Reader_Cache.wifiOnly(context)) return client
    val network = requireNotNull(wifi(context))
    return client
      .newBuilder()
      .socketFactory(network.socketFactory)
      .dns(
        object : okhttp3.Dns {
          override fun lookup(hostname: String) = network.getAllByName(hostname).toList()
        }
      )
      .build()
  }

  fun text(context: Context, key: String, region: Boolean): String {
    require(key.matches(Regex("(www|tw)/[0-9]+/[0-9]+")))
    val (site, book, chapter) = key.split("/")
    val path =
      if (region) "/tools/submit_ajax.ashx?action=user_check_login"
      else "/comic/$book/$chapter.html"
    val request =
      Request.Builder()
        .url("https://$site.manhuagui.com$path")
        .header("User-Agent", "ManhuaguiReader/0.2.0 (Unofficial)")
        .build()
    return transport(context).newCall(request).execute().use { response ->
      check(response.isSuccessful) { "HTTP ${response.code}" }
      val body = requireNotNull(response.body)
      require(!body.source().request(4L * 1024 * 1024 + 1))
      body.string()
    }
  }

  fun directory(context: Context, key: String): File {
    require(key.matches(Regex("(www|tw)/[0-9]+/[0-9]+")))
    return File(context.noBackupFilesDir, "chapters/$key")
  }

  fun read(context: Context, address: String): ByteArray {
    val path = address.removePrefix("offline:")
    val index = path.substringAfterLast('/').toInt()
    require(index in 0..2999)
    val file = File(directory(context, path.substringBeforeLast('/')), "$index.page")
    require(file.length() in 1..limit)
    return file.readBytes()
  }

  fun save(context: Context, key: String, index: Int, url: String): Long {
    require(index in 0..2999 && url.startsWith("https://us.hamreus.com/"))
    val folder = directory(context, key)
    folder.mkdirs()
    val destination = File(folder, "$index.page")
    if (destination.length() in 1..limit) return destination.length()
    if (folder.usableSpace < limit + 10485760) return -1
    val request =
      Request.Builder()
        .url(url)
        .header("Referer", "https://" + key.substringBefore('/') + ".manhuagui.com/")
        .header("User-Agent", "ManhuaguiReader/0.2.0 (Unofficial)")
        .build()
    val temporary = File(folder, "$index.part")
    try {
      transport(context).newCall(request).execute().use { response ->
        val body = requireNotNull(response.body)
        if (!response.isSuccessful) return -response.code.toLong()
        require(body.contentType()?.type == "image" && body.contentLength() <= limit)
        val source = body.source()
        require(!source.request(limit + 1))
        val bytes = source.readByteArray()
        val options = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeByteArray(bytes, 0, bytes.size, options)
        require(options.outWidth in 1..50000 && options.outHeight in 1..200000)
        temporary.writeBytes(bytes)
        check(temporary.renameTo(destination))
        return destination.length()
      }
    } finally {
      temporary.delete()
    }
  }
}
