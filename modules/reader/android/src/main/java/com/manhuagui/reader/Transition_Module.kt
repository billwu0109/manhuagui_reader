package com.manhuagui.reader

import android.animation.ValueAnimator
import android.content.Context
import android.os.Build
import android.view.View
import android.view.animation.AnimationUtils
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.views.ExpoView

class Transition_Module : Module() {
  override fun definition() = ModuleDefinition {
    Name("ScreenTransition")
    View(Screen_Transition::class) {
      Prop("forward") { view: Screen_Transition, value: Boolean -> view.forward = value }
    }
  }
}

// Animate the containing screen on the UI thread without moving the bottom bar.
class Screen_Transition(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  var forward = false
  private var screen: View? = null

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    if (Build.VERSION.SDK_INT >= 26 && !ValueAnimator.areAnimatorsEnabled()) return
    val target = parent as? View ?: return
    screen = target
    target.alpha = if (forward) 0f else 0.35f
    target.translationY = if (forward) 22f * resources.displayMetrics.density else 0f
    target.animate()
      .alpha(1f)
      .translationY(0f)
      .setDuration(if (forward) 230L else 170L)
      .setInterpolator(AnimationUtils.loadInterpolator(context, android.R.interpolator.fast_out_slow_in))
      .start()
  }

  override fun onDetachedFromWindow() {
    screen?.apply {
      animate().cancel()
      alpha = 1f
      translationY = 0f
    }
    screen = null
    super.onDetachedFromWindow()
  }
}
