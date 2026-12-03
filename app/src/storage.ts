import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Recipe } from "./api";

const KEY = "saved_recipes_v1";

export async function loadSaved(): Promise<Recipe[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Recipe[]) : [];
  } catch {
    return [];
  }
}

export async function persistSaved(list: Recipe[]): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(list));
  } catch {}
}
