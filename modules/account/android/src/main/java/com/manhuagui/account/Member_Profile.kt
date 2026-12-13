package com.manhuagui.account

import okhttp3.HttpUrl.Companion.toHttpUrl
import org.jsoup.nodes.Document

data class Member_Profile(val username: String, val avatar: String) {
  companion object {
    fun parse(document: Document, origin: String): Member_Profile? {
      val card = document.selectFirst(".avatar-box") ?: return null
      val name = card.selectFirst("h3")?.text()?.trim()?.takeIf { it.isNotEmpty() } ?: return null
      val image = card.selectFirst("a.img-box img, img")?.attr("src").orEmpty()
      val url =
        origin.toHttpUrl().resolve(image)?.takeIf {
          image.isNotBlank() &&
            it.isHttps &&
            it.port == 443 &&
            it.username.isEmpty() &&
            it.password.isEmpty() &&
            (it.host.endsWith(".mhgui.com") || it.host.endsWith(".manhuagui.com"))
        }
      return Member_Profile(name, url?.toString().orEmpty())
    }
  }
}
