import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatErrorBoundaryState } from "../errorFormatting.ts";
import {
  checkNativeNetwork,
  getNativeDeviceProfile,
  triggerNativeHaptic,
} from "../nativeBridge.ts";

describe("CURATED Native Bridge & ErrorBoundary Helpers", () => {
  it("delegates device telemetry, network check, and haptics to Kotlin/Swift JSI module when present", async () => {
    const hapticCalls = [];
    const mockNative = {
      getDeviceProfile() {
        return {
          platform: "android",
          osVersion: "Android 15 (API 35)",
          deviceModel: "Google Pixel 9",
          architecture: "arm64-v8a",
          nativeEngine: "Kotlin (Expo Modules JSI)",
          isPhysicalDevice: true,
        };
      },
      isNetworkAvailable() {
        return true;
      },
      async triggerHaptic(style) {
        hapticCalls.push(style);
        return true;
      },
    };

    const profile = getNativeDeviceProfile(mockNative);
    assert.equal(profile.isNativeBridgeActive, true);
    assert.equal(profile.nativeEngine, "Kotlin (Expo Modules JSI)");
    assert.equal(profile.deviceModel, "Google Pixel 9");

    assert.equal(checkNativeNetwork(mockNative), true);

    for (const style of ["light", "medium", "success", "error"]) {
      const ok = await triggerNativeHaptic(style, mockNative);
      assert.equal(ok, true);
    }
    assert.deepEqual(hapticCalls, ["light", "medium", "success", "error"]);
  });

  it("falls back safely on Web/Node when native JSI module is null", async () => {
    const profile = getNativeDeviceProfile(null);
    assert.equal(profile.isNativeBridgeActive, false);
    assert.equal(profile.nativeEngine, "Web Fallback (JS)");

    assert.equal(checkNativeNetwork(null), true);
    const hapticResult = await triggerNativeHaptic("medium", null);
    assert.equal(typeof hapticResult, "boolean");
  });

  it("catches unexpected JSI bridge errors without crashing the UI", async () => {
    const brokenNative = {
      getDeviceProfile() {
        throw new Error("JSI host object unavailable");
      },
      isNetworkAvailable() {
        throw new Error("ConnectivityManager null");
      },
      async triggerHaptic() {
        throw new Error("Vibrator permission missing");
      },
    };

    const profile = getNativeDeviceProfile(brokenNative);
    assert.equal(profile.isNativeBridgeActive, false);
    assert.equal(profile.nativeEngine, "Web Fallback (JS)");
    assert.equal(checkNativeNetwork(brokenNative), true);
    assert.equal(await triggerNativeHaptic("error", brokenNative), false);
  });

  it("formats ErrorBoundary fallback messages cleanly for Error, string, and unknown values", () => {
    const fromErr = formatErrorBoundaryState(new Error("Chunk load failed"));
    assert.equal(fromErr.title, "Something Interrupted the Atelier");
    assert.equal(fromErr.detail, "Chunk load failed");

    const fromStr = formatErrorBoundaryState("  Network reset  ");
    assert.equal(fromStr.detail, "Network reset");

    const fromEmpty = formatErrorBoundaryState(null);
    assert.equal(fromEmpty.detail, "An unexpected runtime error occurred.");
  });
});
