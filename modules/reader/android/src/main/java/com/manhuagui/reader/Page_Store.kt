package com.manhuagui.reader

import android.content.Context
import android.graphics.*
import android.os.Handler
import android.os.Looper
import android.util.LruCache
import java.io.IOException
import java.util.concurrent.Executors
import java.util.concurrent.Future
import okhttp3.*

internal class Page_Image(val strips: List<Bitmap>, val bounds: Rect) {
  val ratio
    get() = bounds.height().toFloat() / bounds.width()

  fun draw(canvas: Canvas, destination: RectF, paint: Paint) {
    canvas.save()
    canvas.clipRect(destination)
    canvas.translate(destination.left, destination.top)
    canvas.scale(destination.width() / bounds.width(), destination.height() / bounds.height())
    canvas.translate(-bounds.left.toFloat(), -bounds.top.toFloat())
    var offset = 0
    for (strip in strips) {
      if (
        !canvas.quickReject(
          0f,
          offset.toFloat(),
          strip.width.toFloat(),
          (offset + strip.height).toFloat(),
          Canvas.EdgeType.AA,
        )
      )
        canvas.drawBitmap(strip, null, Rect(0, offset, strip.width, offset + strip.height), paint)
      offset += strip.height
    }
    canvas.restore()
  }
}

private fun trimWhite(bitmap: Bitmap): Rect {
  val width = bitmap.width
  val height = bitmap.height
  val pixels = IntArray(width)
  var left = width
  var right = -1
  var top = height
  var bottom = -1
  for (row in 0 until height step 2) {
    bitmap.getPixels(pixels, 0, width, 0, row, width, 1)
    for (column in 0 until width step 2) {
      val pixel = pixels[column]
      if (Color.red(pixel) < 240 || Color.green(pixel) < 240 || Color.blue(pixel) < 240) {
        left = minOf(left, column)
        right = maxOf(right, column)
        top = minOf(top, row)
        bottom = row
      }
    }
  }
  if (right <= left || bottom <= top) return Rect(0, 0, width, height)
  return Rect(
    maxOf(0, left - 6),
    maxOf(0, top - 6),
    minOf(width, right + 7),
    minOf(height, bottom + 7),
  )
}

private fun decode(bytes: ByteArray, crop: Boolean): Page_Image {
  val options = BitmapFactory.Options().apply { inJustDecodeBounds = true }
  BitmapFactory.decodeByteArray(bytes, 0, bytes.size, options)
  val width = options.outWidth
  val height = options.outHeight
  if (width < 1 || height < 1 || height > 200000 || width > 50000) throw IOException()
  var sample = 1
  while (width / sample > 3000 || width.toLong() * height / sample / sample > 4800000) sample *= 2
  options.inJustDecodeBounds = false
  options.inSampleSize = sample
  val strips = mutableListOf<Bitmap>()
  if (height / sample > 3500) {
    val decoder =
      BitmapRegionDecoder.newInstance(bytes, 0, bytes.size, false) ?: throw IOException()
    try {
      for (top in 0 until height step 2048 * sample) {
        val region = Rect(0, top, width, minOf(height, top + 2048 * sample))
        strips.add(decoder.decodeRegion(region, options) ?: throw IOException())
      }
    } finally {
      decoder.recycle()
    }
  } else
    strips.add(BitmapFactory.decodeByteArray(bytes, 0, bytes.size, options) ?: throw IOException())
  val bounds =
    if (crop && strips.size == 1) trimWhite(strips.first())
    else Rect(0, 0, strips.first().width, strips.sumOf { it.height })
  return Page_Image(strips, bounds)
}

// The view owns its in-flight requests. Only HTTP-cacheable responses persist.
internal class Page_Store(
  private val context: Context,
  private val changed: (Int, Page_Image?) -> Unit,
) {
  companion object {
    private val workers = Executors.newFixedThreadPool(2)
  }

  private val main = Handler(Looper.getMainLooper())
  private val tokens = mutableMapOf<Int, Any>()
  private val pending = mutableMapOf<Int, Pair<Call?, Future<*>>>()
  private val memory =
    object :
      LruCache<Int, Page_Image>(
        minOf(96 * 1024 * 1024, (Runtime.getRuntime().maxMemory() / 4).toInt())
      ) {
      override fun sizeOf(key: Int, value: Page_Image) =
        value.strips.sumOf { it.allocationByteCount }
    }
  val failures = mutableSetOf<Int>()

  operator fun get(index: Int) = memory.get(index)

  fun reset() {
    retain(emptySet())
    memory.evictAll()
    failures.clear()
  }

  fun retain(active: Set<Int>) {
    for (index in pending.keys.toList()) if (index !in active) {
      tokens.remove(index)
      pending.remove(index)?.let {
        it.first?.cancel()
        it.second.cancel(true)
      }
    }
  }

  fun request(index: Int, url: String, origin: String, agent: String, crop: Boolean) {
    if (index in pending || index in failures || get(index) != null) return
    val offline = url.startsWith("offline:")
    if (!offline && !url.startsWith("https://us.hamreus.com/")) return
    val call =
      if (offline) null
      else
        Reader_Cache.client(context)
          .newCall(
            Request.Builder()
              .url(url)
              .header("Referer", origin + "/")
              .header("User-Agent", agent)
              .build()
          )
    val token = Any()
    tokens[index] = token
    val task =
      workers.submit {
        val image =
          try {
            if (call == null) decode(Offline_Pages.read(context, url), crop)
            else
              call.execute().use { response ->
                val body = response.body ?: throw IOException()
                if (!response.isSuccessful || body.contentType()?.type != "image")
                  throw IOException()
                val source = body.source()
                if (source.request(20L * 1024 * 1024 + 1)) throw IOException()
                decode(source.readByteArray(), crop)
              }
          } catch (_: Exception) {
            null
          }
        main.post {
          if (tokens[index] === token) {
            tokens.remove(index)
            pending.remove(index)
            if (image == null) failures.add(index) else memory.put(index, image)
            changed(index, image)
          }
        }
      }
    pending[index] = Pair(call, task)
  }
}
