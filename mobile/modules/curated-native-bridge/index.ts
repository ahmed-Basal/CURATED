import { requireOptionalNativeModule } from "expo-modules-core";

export type NativeHapticStyle = "light" | "medium" | "heavy" | "success" | "error";

export interface RawNativeDeviceProfile {
  platform: string;
  osVersion: string;
  deviceModel: string;
  architecture: string;
  nativeEngine: string;
  isPhysicalDevice: boolean;
}

export interface CuratedNativeBridgeNative {
  getDeviceProfile(): RawNativeDeviceProfile;
  isNetworkAvailable(): boolean;
  triggerHaptic(style: NativeHapticStyle): Promise<boolean>;
}

export function getOptionalNativeBridge(): CuratedNativeBridgeNative | null {
  try {
    return requireOptionalNativeModule<CuratedNativeBridgeNative>("CuratedNativeBridge");
  } catch {
    return null;
  }
}
