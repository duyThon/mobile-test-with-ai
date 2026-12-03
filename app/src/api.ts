import Constants from "expo-constants";
import { Platform } from "react-native";

export type Recipe = {
  name: string;
  timeMinutes: number;
  difficulty: string;
  missing: string[];
  steps: string[];
};

export type SuggestResult = {
  detectedIngredients: string[];
  recipes: Recipe[];
};

// Expo cho biết IP của PC đang chạy `expo start` (vd 192.168.1.5:8081).
// Dùng IP đó cho server (port 3000) -> chạy được cả trên iPhone thật lẫn emulator.
// Có thể override bằng EXPO_PUBLIC_API_URL trong app/.env
function getBaseUrl(): string {
  if (process.env.EXPO_PUBLIC_API_URL) return process.env.EXPO_PUBLIC_API_URL;
  const host = Constants.expoConfig?.hostUri?.split(":")[0];
  if (host) return `http://${host}:3000`;
  return Platform.OS === "android" ? "http://10.0.2.2:3000" : "http://localhost:3000";
}

export async function suggest(
  ingredients: string[],
  imageBase64?: string,
  mediaType?: string
): Promise<SuggestResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 60000);
  try {
    const res = await fetch(`${getBaseUrl()}/suggest`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ingredients, imageBase64, mediaType }),
      signal: controller.signal,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `Lỗi ${res.status}`);
    return data as SuggestResult;
  } catch (e: any) {
    if (e.name === "AbortError") throw new Error("Quá thời gian chờ, thử lại nhé.");
    if (e.message?.includes("Network request failed"))
      throw new Error(`Không kết nối được server (${getBaseUrl()}). Server đã chạy chưa? PC và điện thoại cùng Wi-Fi chưa?`);
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
