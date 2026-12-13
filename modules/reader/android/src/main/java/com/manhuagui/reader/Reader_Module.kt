package com.manhuagui.reader

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class Reader_Module : Module() {
  override fun definition() = ModuleDefinition {
    Name("ChapterSurface")
    AsyncFunction("downloadStatus") { text: String ->
      Download_Service.update(requireNotNull(appContext.reactContext), text)
    }
    AsyncFunction("downloadAllowed") {
      Offline_Pages.allowed(requireNotNull(appContext.reactContext))
    }
    AsyncFunction("downloadText") { key: String, region: Boolean ->
      Offline_Pages.text(requireNotNull(appContext.reactContext), key, region)
    }
    AsyncFunction("downloadDelay") { milliseconds: Int, promise: expo.modules.kotlin.Promise ->
      android.os
        .Handler(android.os.Looper.getMainLooper())
        .postDelayed({ promise.resolve(null) }, milliseconds.toLong())
      Unit
    }
    AsyncFunction("readerStorage") { wifi: Boolean?, limit: Int?, clear: Boolean ->
      val context = requireNotNull(appContext.reactContext)
      val restricted = wifi ?: Reader_Cache.wifiOnly(context)
      val size = limit ?: Reader_Cache.limit(context)
      val bytes = Reader_Cache.configure(context, restricted, size, clear)
      mapOf("wifi" to restricted, "limit" to size, "bytes" to bytes)
    }
    OnDestroy { appContext.reactContext?.let { Download_Service.update(it, "") } }
    AsyncFunction("savePage") { key: String, index: Int, url: String ->
      Offline_Pages.save(requireNotNull(appContext.reactContext), key, index, url).toDouble()
    }
    AsyncFunction("deleteChapter") { key: String ->
      val folder = Offline_Pages.directory(requireNotNull(appContext.reactContext), key)
      !folder.exists() || folder.deleteRecursively()
    }
    View(Chapter_Surface::class) {
      Events("onReaderEvent")
      Prop("document") { view: Chapter_Surface, value: String -> view.load(value) }
      Prop("preferences") { view: Chapter_Surface, value: String -> view.configure(value) }
      Prop("controlsVisible") { view: Chapter_Surface, visible: Boolean ->
        view.controlsVisible = visible
      }
      Prop("command") { view: Chapter_Surface, value: String -> view.command(value) }
    }
  }
}
