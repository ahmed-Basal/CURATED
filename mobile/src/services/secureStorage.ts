import { Platform } from "react-native";

const TOKEN_KEY = "curated_access_token";
const REFRESH_KEY = "curated_refresh_token";

const memoryFallback = new Map<string, string>();

async function getSecureStore() {
  if (Platform.OS === "web") return null;
  try {
    return await import("expo-secure-store");
  } catch {
    return null;
  }
}

async function setItem(key: string, value: string): Promise<void> {
  const secureStore = await getSecureStore();
  if (secureStore) {
    await secureStore.setItemAsync(key, value);
    return;
  }
  if (typeof localStorage !== "undefined") {
    localStorage.setItem(key, value);
    return;
  }
  memoryFallback.set(key, value);
}

async function getItem(key: string): Promise<string | null> {
  const secureStore = await getSecureStore();
  if (secureStore) {
    return secureStore.getItemAsync(key);
  }
  if (typeof localStorage !== "undefined") {
    return localStorage.getItem(key);
  }
  return memoryFallback.get(key) ?? null;
}

async function deleteItem(key: string): Promise<void> {
  const secureStore = await getSecureStore();
  if (secureStore) {
    await secureStore.deleteItemAsync(key);
    return;
  }
  if (typeof localStorage !== "undefined") {
    localStorage.removeItem(key);
    return;
  }
  memoryFallback.delete(key);
}

export interface StoredTokens {
  accessToken: string | null;
  refreshToken: string | null;
}

export const tokenStorage = {
  async save(accessToken: string, refreshToken: string): Promise<void> {
    await Promise.all([setItem(TOKEN_KEY, accessToken), setItem(REFRESH_KEY, refreshToken)]);
  },
  async load(): Promise<StoredTokens> {
    const [accessToken, refreshToken] = await Promise.all([
      getItem(TOKEN_KEY),
      getItem(REFRESH_KEY),
    ]);
    return { accessToken, refreshToken };
  },
  async clear(): Promise<void> {
    await Promise.all([deleteItem(TOKEN_KEY), deleteItem(REFRESH_KEY)]);
  },
};
