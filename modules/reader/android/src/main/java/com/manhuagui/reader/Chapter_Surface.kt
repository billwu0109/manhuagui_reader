package com.manhuagui.reader

import android.animation.ValueAnimator
import android.content.Context
import android.graphics.*
import android.net.ConnectivityManager
import android.view.*
import android.widget.OverScroller
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView
import kotlin.math.*
import org.json.JSONObject

class Chapter_Surface(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  val onReaderEvent by EventDispatcher()
  private val pages = mutableListOf<String>()
  private val ratios = mutableMapOf<Int, Float>()
  private val store =
    Page_Store(context) { index, image ->
      if (image != null) ratios[index] = image.ratio
      invalidate()
    }
  private var agent = ""
  private var origin = ""
  private var page = 0
  private var offset = 0f
  private var scale = 1f
  private var horizontal = 0f
  private var vertical = 0f
  private var mode = "ltr"
  private var fit = "contain"
  private var crop = false
  private var spread = false
  private var volume = false
  private var edge = 0.3f
  private var backgroundColorValue = Color.BLACK
  private val continuous
    get() = mode == "scroll"

  private val step
    get() = if (spread && !continuous) 2 else 1

  private val paint = Paint(Paint.FILTER_BITMAP_FLAG or Paint.ANTI_ALIAS_FLAG)
  private val labelPaint =
    Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = Color.GRAY
      textAlign = Paint.Align.CENTER
      textSize = 15 * resources.displayMetrics.scaledDensity
    }
  private val scroller = OverScroller(context)
  private var lastScroll = 0
  private var multiTouch = false
  private var alignOnLoad = true
  private val failedFrames = mutableListOf<RectF>()
  private val metered
    get() =
      (context.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager)
        .isActiveNetworkMetered

  private var preload = 1
  private var preloadPrevious = false
  private var brightness = -1f
  private val density = resources.displayMetrics.density

  private fun emit(action: String) {
    onReaderEvent(mapOf("action" to action, "page" to page))
  }

  fun load(value: String) {
    val data = JSONObject(value)
    store.reset()
    ratios.clear()
    pages.clear()
    val urls = data.getJSONArray("pages")
    for (index in 0 until urls.length()) pages.add(urls.getString(index))
    agent = data.getString("agent")
    origin = data.getString("origin")
    go(data.optInt("start"))
  }

  fun configure(value: String) {
    val data = JSONObject(value)
    val newCrop = data.optBoolean("crop")
    if (crop != newCrop) {
      store.reset()
      ratios.clear()
      crop = newCrop
    }
    val geometryChanged =
      mode != data.optString("mode") ||
        spread != data.optBoolean("spread") ||
        fit != data.optString("fit")
    mode = data.optString("mode", "ltr")
    fit = data.optString("fit", "contain")
    spread = data.optBoolean("spread")
    preload = data.optInt("preload", 1).coerceIn(0, 2)
    edge = data.optDouble("edge", 0.3).toFloat()
    volume = data.optBoolean("volume")
    backgroundColorValue = Color.parseColor(data.optString("background", "#101311"))
    brightness = data.optDouble("brightness", -1.0).toFloat()
    if (isAttachedToWindow) applyWindow(true)
    if (geometryChanged) go(page)
    invalidate()
  }

  fun command(value: String) {
    if (value.isBlank()) return
    val data = JSONObject(value)
    when (data.optString("action")) {
      "go" -> go(data.optInt("page"))
      "forward" -> turn(1)
      "back" -> turn(-1)
      "retry" -> {
        store.failures.clear()
        invalidate()
      }
    }
    requestFocus()
  }

  var controlsVisible = false
    set(value) {
      if (field == value) return
      field = value
      if (isAttachedToWindow) applyWindow(true)
    }

  private fun applyWindow(active: Boolean) {
    val window = appContext.currentActivity?.window ?: return
    val controller = WindowCompat.getInsetsController(window, this)
    if (active && !controlsVisible) {
      // Hiding the gesture bar makes the first edge swipe reveal system bars and turn a page.
      val edges =
        androidx.core.view.ViewCompat.getRootWindowInsets(this)
          ?.getInsets(WindowInsetsCompat.Type.systemGestures())
      if (
        android.os.Build.VERSION.SDK_INT >= 34 &&
          edges != null &&
          (edges.left > 0 || edges.right > 0)
      ) {
        controller.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_DEFAULT
        controller.show(WindowInsetsCompat.Type.navigationBars())
        controller.hide(WindowInsetsCompat.Type.statusBars())
      } else {
        controller.systemBarsBehavior =
          WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        controller.hide(WindowInsetsCompat.Type.systemBars())
      }
    } else {
      controller.show(WindowInsetsCompat.Type.systemBars())
      controller.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_DEFAULT
    }
    val attributes = window.attributes
    attributes.screenBrightness = if (active) brightness else -1f
    window.attributes = attributes
  }

  init {
    setWillNotDraw(false)
    isFocusableInTouchMode = true
    keepScreenOn = true
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    requestFocus()
    applyWindow(true)
  }

  override fun onDetachedFromWindow() {
    resetSlide()
    scroller.forceFinished(true)
    store.reset()
    applyWindow(false)
    super.onDetachedFromWindow()
  }

  override fun onWindowFocusChanged(focus: Boolean) {
    super.onWindowFocusChanged(focus)
    if (focus && isAttachedToWindow) applyWindow(true)
  }

  override fun onKeyDown(code: Int, event: KeyEvent): Boolean {
    if (volume && (code == KeyEvent.KEYCODE_VOLUME_UP || code == KeyEvent.KEYCODE_VOLUME_DOWN)) {
      if (event.repeatCount == 0) turn(if (code == KeyEvent.KEYCODE_VOLUME_UP) -1 else 1)
      return true
    }
    return super.onKeyDown(code, event)
  }

  private fun go(target: Int) {
    if (pages.isEmpty()) return
    scroller.forceFinished(true)
    resetSlide()
    page = target.coerceIn(pages.indices)
    preloadPrevious = !metered
    alignOnLoad = true
    offset = 0f
    horizontal = 0f
    vertical = 0f
    scale = 1f
    emit("position")
    invalidate()
  }

  private var slide = 0f
  private var animation: ValueAnimator? = null
  private val forwardSign
    get() = if (mode == "rtl") 1 else -1

  private fun resetSlide() {
    animation?.removeAllListeners()
    animation?.cancel()
    animation = null
    slide = 0f
    invalidate()
  }

  private fun neighbor(direction: Int): Int? {
    if (direction < 0 && page == 0) return null
    return (page + direction * step).coerceAtLeast(0).takeIf { it in pages.indices }
  }

  private fun settle(direction: Int) {
    val target = if (direction == 0) null else neighbor(direction)
    val end = if (target == null) 0f else width.toFloat() * direction * forwardSign
    val animator = ValueAnimator.ofFloat(slide, end)
    animation = animator
    animator.duration = (100 + 140 * abs(end - slide) / max(1, width)).toLong()
    animator.interpolator = android.view.animation.DecelerateInterpolator()
    animator.addUpdateListener {
      slide = it.animatedValue as Float
      invalidate()
    }
    animator.addListener(
      object : android.animation.AnimatorListenerAdapter() {
        override fun onAnimationEnd(value: android.animation.Animator) {
          animation = null
          slide = 0f
          if (target != null) go(target)
          else if (direction != 0) emit(if (direction > 0) "next" else "previous")
        }
      }
    )
    animator.start()
  }

  private fun turn(direction: Int) {
    if (pages.isEmpty() || animation != null) return
    val target = neighbor(direction)
    if (target == null && slide == 0f) emit(if (direction > 0) "next" else "previous")
    else if (!continuous && scale == 1f && width > 0) settle(direction)
    else if (target != null) go(target)
  }

  private fun pageHeight(index: Int) = max(height / 5f, width * (ratios[index] ?: 1.43f))

  private fun scroll(distance: Float) {
    if (pages.isEmpty()) return
    val old = page
    offset += distance
    while (offset < 0 && page > 0) {
      page--
      offset += pageHeight(page)
    }
    while (page < pages.lastIndex && offset >= pageHeight(page)) {
      offset -= pageHeight(page)
      page++
    }
    offset =
      offset.coerceIn(
        0f,
        max(
          0f,
          pageHeight(page) -
            if (page == pages.lastIndex) min(height.toFloat(), pageHeight(page)) else 0f,
        ),
      )
    if (page != old) emit("position")
    invalidate()
  }

  private fun frame(index: Int, first: Int = page): RectF {
    val slot = width.toFloat() / step
    val start = if (step == 1) 0f else if ((index == first) == (mode == "rtl")) slot else 0f
    val ratio = ratios[index] ?: 1.43f
    val w =
      when {
        step == 2 -> min(slot, height / ratio)
        fit == "width" -> slot
        fit == "height" -> height / ratio
        else -> min(slot, height / ratio)
      }
    val h = w * ratio
    val left =
      if (step == 2 && first < pages.lastIndex) {
        if (start == 0f) slot - w else slot
      } else start + (slot - w) / 2
    val top = (height - h) / 2
    return RectF(left, top, left + w, top + h)
  }

  private fun clamp() {
    val rect = frame(page)
    val x =
      max(
        0f,
        ((if (step == 2 || continuous) width.toFloat() else rect.width()) * scale - width) / 2,
      )
    val y = max(0f, ((if (continuous) height.toFloat() else rect.height()) * scale - height) / 2)
    horizontal = horizontal.coerceIn(-x, x)
    vertical = vertical.coerceIn(-y, y)
  }

  private fun zoom(target: Float, x: Float, y: Float) {
    val next = target.coerceIn(1f, 5f)
    val factor = next / scale
    horizontal = horizontal * factor + (x - width / 2) * (1 - factor)
    vertical = vertical * factor + (y - height / 2) * (1 - factor)
    scale = next
    clamp()
    invalidate()
  }

  override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
    super.onSizeChanged(w, h, oldw, oldh)
    resetSlide()
    if (oldw > 0) offset *= w.toFloat() / oldw
    scale = 1f
    horizontal = 0f
    vertical = 0f
  }

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    canvas.clipRect(0, 0, width, height)
    canvas.drawColor(backgroundColorValue)
    if (pages.isEmpty() || width == 0 || height == 0) return
    if (alignOnLoad && ratios.containsKey(page)) {
      if (!continuous && step == 1) {
        val rect = frame(page)
        vertical = max(0f, -rect.top)
        horizontal = max(0f, -rect.left) * (if (mode == "rtl") -1 else 1)
      }
      alignOnLoad = false
    }
    failedFrames.clear()
    val visible = linkedMapOf<Int, RectF>()
    if (continuous) {
      var top = -offset
      var index = page
      while (index < pages.size && top < height) {
        val bottom = top + pageHeight(index)
        visible[index] = RectF(0f, top, width.toFloat(), bottom)
        top = bottom
        index++
      }
    } else for (index in page until min(page + step, pages.size)) visible[index] = frame(index)
    val wanted = visible.keys.toMutableSet()

    val adjacent = if (slide == 0f) null else neighbor(slide.sign.toInt() * forwardSign)
    val incoming = linkedMapOf<Int, RectF>()
    if (adjacent != null) {
      for (index in adjacent until min(adjacent + step, pages.size)) {
        incoming[index] = frame(index, adjacent)
        wanted.add(index)
      }
    }
    for (distance in 1..preload) {
      wanted.add(visible.keys.last() + distance)
      if (preloadPrevious) wanted.add(page - distance)
    }
    store.retain(wanted)
    for (index in wanted) if (index in pages.indices)
      store.request(index, pages[index], origin, agent, crop)
    canvas.save()
    canvas.translate(slide, 0f)
    canvas.clipRect(0, 0, width, height)
    canvas.translate(horizontal, vertical)
    canvas.scale(scale, scale, width / 2f, height / 2f)
    drawPages(canvas, visible, true)
    canvas.restore()
    if (adjacent != null) {
      canvas.save()
      canvas.translate(slide - slide.sign * width, 0f)
      canvas.clipRect(0, 0, width, height)
      if (step == 1) {
        val rect = incoming.getValue(adjacent)
        canvas.translate(max(0f, -rect.left) * -forwardSign, max(0f, -rect.top))
      }
      drawPages(canvas, incoming, false)
      canvas.restore()
    }
  }

  private fun drawPages(canvas: Canvas, frames: Map<Int, RectF>, current: Boolean) {
    for ((index, rect) in frames) {
      val image = store[index]
      if (image != null) image.draw(canvas, rect, paint)
      else {
        if (current && index in store.failures) failedFrames.add(rect)
        val message =
          if (index in store.failures)
            context.readerText("第") + " " + (index + 1) + " " + context.readerText("页加载失败 · 点击重试")
          else context.readerText("加载中") + "  " + (index + 1)
        canvas.drawText(
          message,
          rect.centerX(),
          rect.centerY().coerceIn(0f, height.toFloat()),
          labelPaint,
        )
      }
    }
  }

  private val pinch =
    ScaleGestureDetector(
        context,
        object : ScaleGestureDetector.SimpleOnScaleGestureListener() {
          override fun onScale(detector: ScaleGestureDetector): Boolean {
            zoom(scale * detector.scaleFactor, detector.focusX, detector.focusY)
            return true
          }
        },
      )
      .apply { isQuickScaleEnabled = false }
  private val gestures =
    GestureDetector(
      context,
      object : GestureDetector.SimpleOnGestureListener() {
        override fun onDown(event: MotionEvent): Boolean {
          scroller.forceFinished(true)
          return true
        }

        override fun onDoubleTap(event: MotionEvent): Boolean {
          zoom(if (scale > 1f) 1f else 2.4f, event.x, event.y)
          return true
        }

        override fun onLongPress(event: MotionEvent) {
          if (!multiTouch) emit("options")
        }

        override fun onSingleTapConfirmed(event: MotionEvent): Boolean {
          if (
            failedFrames.any {
              it.contains(event.x, event.y) || abs(it.centerY() - event.y) < 36 * density
            }
          ) {
            store.failures.clear()
            invalidate()
            return true
          }
          val coordinate = if (continuous) event.y / height else event.x / width
          when {
            coordinate < edge -> turn(if (mode == "rtl") 1 else -1)
            coordinate > 1 - edge -> turn(if (mode == "rtl") -1 else 1)
            else -> emit("menu")
          }
          return true
        }

        override fun onScroll(
          first: MotionEvent?,
          event: MotionEvent,
          dx: Float,
          dy: Float,
        ): Boolean {
          if (multiTouch) return true
          val distance = event.x - startX
          if (
            !continuous &&
              scale == 1f &&
              frame(page).width() <= width + 1 &&
              (slide != 0f || abs(distance) > abs(event.y - startY))
          ) {
            val direction = distance.sign.toInt() * forwardSign
            slide =
              if (neighbor(direction) == null) distance * 0.2f
              else distance.coerceIn(-width.toFloat(), width.toFloat())
            invalidate()
          } else if (continuous && scale == 1f) scroll(dy)
          else {
            horizontal -= dx
            vertical -= dy
            clamp()
            invalidate()
          }
          return true
        }

        override fun onFling(
          first: MotionEvent?,
          event: MotionEvent,
          vx: Float,
          vy: Float,
        ): Boolean {
          if (continuous && scale == 1f && !multiTouch) {
            lastScroll = 0
            scroller.fling(0, 0, 0, -vy.toInt(), 0, 0, -height * 3, height * 3)
            postInvalidateOnAnimation()
          }
          return true
        }
      },
    )

  override fun computeScroll() {
    if (scroller.computeScrollOffset()) {
      scroll((scroller.currY - lastScroll).toFloat())
      lastScroll = scroller.currY
      postInvalidateOnAnimation()
    }
  }

  private var startX = 0f
  private var startY = 0f
  private var startedAtEnd = false

  override fun onTouchEvent(event: MotionEvent): Boolean {
    if (pages.isEmpty() || animation != null) return true
    if (event.actionMasked == MotionEvent.ACTION_DOWN) {
      startX = event.x
      startY = event.y
      multiTouch = false
      startedAtEnd = page == pages.lastIndex && offset + height >= pageHeight(page) - 1
    }
    if (event.pointerCount > 1) {
      multiTouch = true
      if (slide != 0f) resetSlide()
    }
    if (event.actionMasked == MotionEvent.ACTION_CANCEL) resetSlide()
    pinch.onTouchEvent(event)
    gestures.onTouchEvent(event)
    if (event.actionMasked == MotionEvent.ACTION_UP && !multiTouch && scale == 1f) {
      val dx = event.x - startX
      val dy = event.y - startY
      if (continuous && startedAtEnd && dy < -65 * density) emit("next")
      if (!continuous && slide != 0f) {
        if (abs(dx) > max(35 * density, abs(dy)) && dx * slide > 0)
          turn(dx.sign.toInt() * forwardSign)
        else settle(0)
      }
    }
    return true
  }
}
