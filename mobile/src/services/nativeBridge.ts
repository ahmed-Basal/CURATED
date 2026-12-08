import type {
  CuratedNativeBridgeNative,
  NativeHapticStyle,
} from "../../modules/curated-native-bridge/index";

export type HapticStyle = NativeHapticStyle;

export interface NativeDeviceProfile {
  platform: string;
  osVersion: string;
  deviceModel: string;
  architecture: string;
  nativeEngine: string;
  isPhysicalDevice: boolean;
  isNativeBridgeActive: boolean;
}

function resolveRuntimeBridge(): CuratedNativeBridgeNative | null {
  try {
    const expoGlobal = globalThis as unknown as {
      expo?: { modules?: Record<string, unknown> };
    };
    const direct = expoGlobal.expo?.modules?.CuratedNativeBridge as
      | CuratedNativeBridgeNative
      | undefined;
    if (direct) {
      return direct;
    }

    if (typeof require === "function") {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const mod = require("expo-modules-core") as {
        requireOptionalNativeModule?: <T>(name: string) => T | null;
      };
      if (typeof mod?.requireOptionalNativeModule === "function") {
        return mod.requireOptionalNativeModule<CuratedNativeBridgeNative>("CuratedNativeBridge");
      }
    }
  } catch {
    // Web, Node test runner, or Expo Go without custom dev client
  }
  return null;
}

function getWebFallbackProfile(): NativeDeviceProfile {
  const hasNavigator = typeof navigator !== "undefined";
  const ua = hasNavigator && typeof navigator.userAgent === "string" ? navigator.userAgent : "";
  const isMobileBrowser = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);

  return {
    platform: hasNavigator ? "web" : "node",
    osVersion: hasNavigator
      ? "Browser Runtime"
      : `Node ${typeof process !== "undefined" ? process.version : ""}`.trim(),
    deviceModel: isMobileBrowser ? "Mobile Browser" : "Web Client",
    architecture: "js",
    nativeEngine: "Web Fallback (JS)",
    isPhysicalDevice: isMobileBrowser,
    isNativeBridgeActive: false,
  };
}

export function getNativeDeviceProfile(
  nativeOverride?: CuratedNativeBridgeNative | null
): NativeDeviceProfile {
  const native = nativeOverride === undefined ? resolveRuntimeBridge() : nativeOverride;
  if (!native) {
    return getWebFallbackProfile();
  }

  try {
    const profile = native.getDeviceProfile();
    return {
      ...profile,
      isNativeBridgeActive: true,
    };
  } catch {
    return getWebFallbackProfile();
  }
}

export function checkNativeNetwork(
  nativeOverride?: CuratedNativeBridgeNative | null
): boolean {
  const native = nativeOverride === undefined ? resolveRuntimeBridge() : nativeOverride;
  if (native) {
    try {
      return Boolean(native.isNetworkAvailable());
    } catch {
      // Fall through to web/JS check
    }
  }

  if (typeof navigator !== "undefined" && typeof navigator.onLine === "boolean") {
    return navigator.onLine;
  }
  return true;
}

export async function triggerNativeHaptic(
  style: HapticStyle = "light",
  nativeOverride?: CuratedNativeBridgeNative | null
): Promise<boolean> {
  const native = nativeOverride === undefined ? resolveRuntimeBridge() : nativeOverride;
  if (native) {
    try {
      return await native.triggerHaptic(style);
    } catch {
      return false;
    }
  }

  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    try {
      const duration = style === "light" ? 15 : style === "heavy" || style === "error" ? 40 : 25;
      return Boolean(navigator.vibrate(duration));
    } catch {
      return false;
    }
  }

  return false;
}
