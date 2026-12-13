package com.manhuagui.reader

import android.content.Context

internal fun Context.readerText(key: String): String =
  getSharedPreferences("reader.alerts", Context.MODE_PRIVATE).getString("text.$key", key) ?: key
