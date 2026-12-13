package com.manhuagui.account

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

class Session_Storage(context: Context, private val site: String) {
  private val preferences = context.getSharedPreferences("account_sessions", Context.MODE_PRIVATE)
  private val alias = "manhuagui.session.$site"

  private fun key(): SecretKey {
    val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
    (store.getKey(alias, null) as? SecretKey)?.let {
      return it
    }
    return KeyGenerator.getInstance("AES", "AndroidKeyStore")
      .apply {
        init(
          KeyGenParameterSpec.Builder(
              alias,
              KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT,
            )
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .build()
        )
      }
      .generateKey()
  }

  fun clear() {
    check(preferences.edit().remove(site).commit())
  }

  fun save(data: String) {
    if (data.isEmpty()) return clear()
    val cipher = Cipher.getInstance("AES/GCM/NoPadding")
    cipher.init(Cipher.ENCRYPT_MODE, key())
    val encrypted = cipher.iv + cipher.doFinal(data.toByteArray())
    check(
      preferences.edit().putString(site, Base64.encodeToString(encrypted, Base64.NO_WRAP)).commit()
    )
  }

  fun read(): String? {
    val data = preferences.getString(site, null) ?: return null
    val encrypted = Base64.decode(data, Base64.NO_WRAP)
    val cipher = Cipher.getInstance("AES/GCM/NoPadding")
    cipher.init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(128, encrypted.copyOfRange(0, 12)))
    return String(cipher.doFinal(encrypted, 12, encrypted.size - 12), Charsets.UTF_8)
  }
}
