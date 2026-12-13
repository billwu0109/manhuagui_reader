package com.manhuagui.reader

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class Reader_Module : Module() {
  override fun definition() = ModuleDefinition {
    Name("ChapterSurface")
    View(Chapter_Surface::class) {
      Events("onReaderEvent")
      Prop("document") { view: Chapter_Surface, value: String -> view.load(value) }
      Prop("preferences") { view: Chapter_Surface, value: String -> view.configure(value) }
      Prop("command") { view: Chapter_Surface, value: String -> view.command(value) }
    }
  }
}
