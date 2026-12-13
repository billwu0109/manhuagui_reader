package com.manhuagui.account

import org.jsoup.Jsoup

data class Shelf_Page(
  val status: String,
  val books: List<Map<String, String>> = emptyList(),
  val next: Int = 0,
) {
  companion object {
    fun parse(html: String, page: Int) = parse(Jsoup.parse(html), page)

    fun parse(document: org.jsoup.nodes.Document, page: Int): Shelf_Page {
      val rows = document.select(".dy_content_li")
      val books =
        rows.mapNotNull { row ->
          val link = row.selectFirst("h3 a[href]") ?: return@mapNotNull null
          val path = link.attr("href")
          if (!path.matches(Regex("/comic/[0-9]+/")) || link.text().isBlank())
            return@mapNotNull null
          val image = row.selectFirst("img")
          val source = image?.attr("data-src").orEmpty().ifBlank { image?.attr("src").orEmpty() }
          val cover =
            if (Regex("""^(https:)?//[a-zA-Z0-9.-]+\.mhgui\.com/""").containsMatchIn(source))
              source.replaceFirst(Regex("^//"), "https://")
            else ""
          val latest =
            row
              .selectFirst("em a[href]")
              ?.takeIf { it.attr("href").startsWith(path) }
              ?.takeIf { it.attr("href").removePrefix(path).matches(Regex("""\d+\.html""")) }
          mapOf(
            "path" to path,
            "title" to link.text(),
            "cover" to cover,
            "chapter" to latest?.text().orEmpty(),
            "latestPath" to latest?.attr("href").orEmpty(),
            "score" to "",
            "updated" to
              row
                .select("em")
                .getOrNull(1)
                ?.text()
                ?.takeIf { it.matches(Regex("""\d{4}-\d{2}-\d{2}""")) }
                .orEmpty(),
          )
        }
      if (books.size != rows.size) return Shelf_Page("unknown")
      if (
        books.isEmpty() &&
          !Regex("""共\s*0\s*[条條]?[记記][录錄]|[暂无暫無没有還沒]{2,}.{0,12}[订訂][阅閱]""")
            .containsMatchIn(document.text())
      )
        return Shelf_Page("unknown")
      val nextLink =
        document.select("a[href]").firstOrNull {
          it.text().startsWith("下一页") || it.text().startsWith("下一頁")
        }
      if (nextLink != null && nextLink.attr("href") != "/user/book/shelf/${page+1}")
        return Shelf_Page("unknown")
      return Shelf_Page(
        "active",
        books.distinctBy { it["path"] },
        if (nextLink == null) 0 else page + 1,
      )
    }
  }
}
