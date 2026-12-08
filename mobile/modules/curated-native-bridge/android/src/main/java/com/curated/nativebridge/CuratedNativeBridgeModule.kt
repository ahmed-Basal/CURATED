package com.curated.nativebridge

import android.content.Context
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class CuratedNativeBridgeModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("CuratedNativeBridge")

    Function("getDeviceProfile") {
      val manufacturer = Build.MANUFACTURER.orEmpty().trim()
      val model = Build.MODEL.orEmpty().trim()
      val deviceModel = if (model.startsWith(manufacturer, ignoreCase = true)) {
        model
      } else {
        "$manufacturer $model".trim()
      }

      val isEmulator =
        Build.FINGERPRINT.contains("generic", ignoreCase = true) ||
        Build.FINGERPRINT.contains("unknown", ignoreCase = true) ||
        Build.MODEL.contains("google_sdk", ignoreCase = true) ||
        Build.MODEL.contains("Emulator", ignoreCase = true) ||
        Build.MODEL.contains("Android SDK built for x86", ignoreCase = true) ||
        Build.MANUFACTURER.contains("Genymotion", ignoreCase = true)

      return@Function mapOf(
        "platform" to "android",
        "osVersion" to "Android ${Build.VERSION.RELEASE} (API ${Build.VERSION.SDK_INT})",
        "deviceModel" to if (deviceModel.isNotEmpty()) deviceModel else "Android Device",
        "architecture" to (Build.SUPPORTED_ABIS.firstOrNull() ?: "unknown"),
        "nativeEngine" to "Kotlin (Expo Modules JSI)",
        "isPhysicalDevice" to !isEmulator
      )
    }

    Function("isNetworkAvailable") {
      return@Function try {
        val context = appContext.reactContext ?: return@Function true
        val cm = context.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
          ?: return@Function true
        val activeNetwork = cm.activeNetwork ?: return@Function false
        val capabilities = cm.getNetworkCapabilities(activeNetwork) ?: return@Function false
        capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
      } catch (_: Throwable) {
        true
      }
    }

    AsyncFunction("triggerHaptic") { style: String ->
      val context = appContext.reactContext ?: return@AsyncFunction false
      val vibrator = getVibrator(context) ?: return@AsyncFunction false
      if (!vibrator.hasVibrator()) return@AsyncFunction false

      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        val effect = when (style) {
          "light" -> VibrationEffect.createOneShot(18L, 80)
          "medium" -> VibrationEffect.createOneShot(30L, 140)
          "heavy" -> VibrationEffect.createOneShot(45L, 220)
          "success" -> VibrationEffect.createWaveform(longArrayOf(0L, 20L, 45L, 28L), intArrayOf(0, 120, 0, 200), -1)
          "error" -> VibrationEffect.createWaveform(longArrayOf(0L, 35L, 40L, 35L, 40L, 45L), intArrayOf(0, 200, 0, 200, 0, 255), -1)
          else -> VibrationEffect.createOneShot(25L, VibrationEffect.DEFAULT_AMPLITUDE)
        }
        vibrator.vibrate(effect)
      } else {
        @Suppress("DEPRECATION")
        val duration = when (style) {
          "light" -> 18L
          "heavy", "error" -> 45L
          else -> 28L
        }
        @Suppress("DEPRECATION")
        vibrator.vibrate(duration)
      }
      return@AsyncFunction true
    }
  }

  private fun getVibrator(context: Context): Vibrator? {
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      val manager = context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager
      manager?.defaultVibrator
    } else {
      @Suppress("DEPRECATION")
      context.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
    }
  }
}
