package com.manhuagui.account

import java.util.Locale

internal object Initial_Language {
  fun choose(locale: Locale): String {
    val traditional =
      locale.language in setOf("zh", "yue") &&
        locale.script != "Hans" &&
        (locale.script == "Hant" || locale.country in setOf("TW", "HK", "MO"))
    return if (traditional) "zh-TW" else "zh-CN"
  }
}
