package com.manhuagui.account

import java.util.Locale
import org.junit.Assert.*
import org.junit.Test

class Initial_Language_Test {
  @Test
  fun traditional() {
    for (tag in
      listOf("zh-TW", "zh-HK", "zh-MO", "zh-Hant", "zh-Hant-HK", "yue-Hant-HK")) assertEquals(
      tag,
      "zh-TW",
      Initial_Language.choose(Locale.forLanguageTag(tag)),
    )
  }

  @Test
  fun fallback() {
    for (tag in listOf("en-CA", "zh-CN", "zh-SG", "zh-Hans-HK", "en-HK", "fr", "zh")) assertEquals(
      tag,
      "zh-CN",
      Initial_Language.choose(Locale.forLanguageTag(tag)),
    )
  }
}
