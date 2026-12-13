package com.manhuagui.reader

import android.content.Context
import android.os.Build
import android.view.View
import androidx.activity.BackEventCompat
import androidx.activity.OnBackPressedCallback
import androidx.activity.OnBackPressedDispatcherOwner
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView

class Back_Module : Module() {
  override fun definition() = ModuleDefinition {
    Name("BackPreview")
    View(Back_Preview::class) {
      Events("onCommitBack")
      Prop("previewEnabled") { view: Back_Preview, value: Boolean -> view.previewEnabled = value }
    }
  }
}

// The marker is mounted only inside the foreground screen's non-collapsible wrapper.
class Back_Preview(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  val onCommitBack by EventDispatcher()
  var previewEnabled = false
  private var screen: View? = null
  private val callback =
    object : OnBackPressedCallback(true) {
      override fun handleOnBackStarted(backEvent: BackEventCompat) {
        screen?.apply {
          animate().cancel()
          alpha = 1f
          translationY = 0f
        }
      }

      override fun handleOnBackProgressed(backEvent: BackEventCompat) {
        if (!previewEnabled) return
        val progress = backEvent.progress.coerceIn(0f, 1f)
        val direction = if (backEvent.swipeEdge == BackEventCompat.EDGE_LEFT) 1 else -1
        screen?.apply {
          translationX = direction * width * 0.24f * progress
          scaleX = 1f - 0.1f * progress
          scaleY = scaleX
        }
      }

      override fun handleOnBackCancelled() {
        screen?.animate()?.translationX(0f)?.scaleX(1f)?.scaleY(1f)?.setDuration(150)?.start()
      }

      override fun handleOnBackPressed() {
        onCommitBack(emptyMap<String, Any>())
      }
    }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    // Android 13 dispatches Back through AndroidX even without animation progress.
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return
    val owner = appContext.currentActivity as? OnBackPressedDispatcherOwner ?: return
    screen = parent as? View
    owner.onBackPressedDispatcher.addCallback(callback)
  }

  override fun onDetachedFromWindow() {
    callback.remove()
    screen?.apply {
      animate().cancel()
      translationX = 0f
      scaleX = 1f
      scaleY = 1f
    }
    screen = null
    super.onDetachedFromWindow()
  }
}
