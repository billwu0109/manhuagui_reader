package com.manhuagui.account

internal object Chapter_Changes {
  fun latest(books: List<Map<String, String>>): Map<String, String> =
    books
      .mapNotNull { book ->
        val path = book["path"] ?: return@mapNotNull null
        val chapter =
          book["latestPath"]?.takeIf {
            it.startsWith(path) && it.removePrefix(path).matches(Regex("""\d+\.html"""))
          } ?: return@mapNotNull null
        path to chapter
      }
      .toMap()

  fun changes(previous: Map<String, String>, latest: Map<String, String>) =
    latest
      .filter { (path, chapter) -> previous.containsKey(path) && previous[path] != chapter }
      .keys
}
