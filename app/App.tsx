import { StatusBar } from "expo-status-bar";
import * as ImagePicker from "expo-image-picker";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { Recipe, SuggestResult, suggest } from "./src/api";
import { loadSaved, persistSaved } from "./src/storage";

type Screen = "home" | "results" | "saved";
type Photo = { uri: string; base64: string; mediaType: string };

export default function App() {
  const [screen, setScreen] = useState<Screen>("home");
  const [ingredients, setIngredients] = useState<string[]>([]);
  const [input, setInput] = useState("");
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SuggestResult | null>(null);
  const [saved, setSaved] = useState<Recipe[]>([]);

  useEffect(() => {
    loadSaved().then(setSaved);
  }, []);

  const addIngredient = () => {
    const items = input
      .split(/[,\n]/)
      .map((s) => s.trim())
      .filter((s) => s && !ingredients.includes(s));
    if (items.length) setIngredients([...ingredients, ...items]);
    setInput("");
  };

  const removeIngredient = (name: string) =>
    setIngredients(ingredients.filter((i) => i !== name));

  const handlePicked = (res: ImagePicker.ImagePickerResult) => {
    if (res.canceled || !res.assets?.[0]?.base64) return;
    const a = res.assets[0];
    setPhoto({ uri: a.uri, base64: a.base64!, mediaType: a.mimeType ?? "image/jpeg" });
  };

  const takePhoto = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return Alert.alert("Cần quyền camera", "Hãy cấp quyền camera trong Cài đặt.");
    handlePicked(await ImagePicker.launchCameraAsync({ base64: true, quality: 0.4 }));
  };

  const pickPhoto = async () => {
    handlePicked(
      await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        base64: true,
        quality: 0.4,
      })
    );
  };

  const submit = async () => {
    Keyboard.dismiss();
    // gom luôn text đang gõ dở
    const pending = input
      .split(/[,\n]/)
      .map((s) => s.trim())
      .filter(Boolean);
    const all = [...new Set([...ingredients, ...pending])];
    if (all.length === 0 && !photo) {
      return Alert.alert("Chưa có nguyên liệu", "Nhập nguyên liệu hoặc chụp ảnh nhé.");
    }
    setIngredients(all);
    setInput("");
    setLoading(true);
    try {
      const data = await suggest(all, photo?.base64, photo?.mediaType);
      if (data.recipes.length === 0) {
        Alert.alert("Không tìm thấy nguyên liệu", "Thử ảnh rõ hơn hoặc nhập tay nhé.");
        return;
      }
      setIngredients(data.detectedIngredients);
      setResult(data);
      setScreen("results");
    } catch (e: any) {
      Alert.alert("Có lỗi", e.message ?? "Không rõ lỗi");
    } finally {
      setLoading(false);
    }
  };

  const isSaved = (r: Recipe) => saved.some((s) => s.name === r.name);
  const toggleSave = (r: Recipe) => {
    const next = isSaved(r) ? saved.filter((s) => s.name !== r.name) : [r, ...saved];
    setSaved(next);
    persistSaved(next);
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.root} edges={["top", "bottom"]}>
        <StatusBar style="dark" />
        <View style={styles.body}>
          {screen === "home" && (
            <KeyboardAvoidingView
              style={{ flex: 1 }}
              behavior={Platform.OS === "ios" ? "padding" : undefined}
            >
              <ScrollView contentContainerStyle={styles.pad} keyboardShouldPersistTaps="handled">
                <Text style={styles.title}>🍳 Tủ lạnh có gì?</Text>
                <Text style={styles.sub}>Nhập hoặc chụp nguyên liệu, AI gợi ý món cho bạn.</Text>

                <View style={styles.row}>
                  <TextInput
                    style={styles.input}
                    placeholder="vd: trứng, cà chua, hành"
                    value={input}
                    onChangeText={setInput}
                    onSubmitEditing={addIngredient}
                    returnKeyType="done"
                  />
                  <Pressable style={styles.addBtn} onPress={addIngredient}>
                    <Text style={styles.addBtnText}>Thêm</Text>
                  </Pressable>
                </View>

                <View style={styles.chips}>
                  {ingredients.map((i) => (
                    <Pressable key={i} style={styles.chip} onPress={() => removeIngredient(i)}>
                      <Text style={styles.chipText}>{i}  ✕</Text>
                    </Pressable>
                  ))}
                </View>

                <View style={styles.row}>
                  <Pressable style={[styles.outlineBtn, { flex: 1 }]} onPress={takePhoto}>
                    <Text style={styles.outlineText}>📷 Chụp ảnh</Text>
                  </Pressable>
                  <Pressable style={[styles.outlineBtn, { flex: 1 }]} onPress={pickPhoto}>
                    <Text style={styles.outlineText}>🖼️ Chọn ảnh</Text>
                  </Pressable>
                </View>

                {photo && (
                  <View style={styles.photoWrap}>
                    <Image source={{ uri: photo.uri }} style={styles.photo} />
                    <Pressable style={styles.photoRemove} onPress={() => setPhoto(null)}>
                      <Text style={{ color: "#fff" }}>✕</Text>
                    </Pressable>
                  </View>
                )}

                <Pressable
                  style={[styles.primaryBtn, loading && { opacity: 0.6 }]}
                  onPress={submit}
                  disabled={loading}
                >
                  {loading ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={styles.primaryText}>Gợi ý món</Text>
                  )}
                </Pressable>
              </ScrollView>
            </KeyboardAvoidingView>
          )}

          {screen === "results" && result && (
            <ScrollView contentContainerStyle={styles.pad}>
              <Pressable onPress={() => setScreen("home")}>
                <Text style={styles.back}>‹ Quay lại</Text>
              </Pressable>
              <Text style={styles.title}>Món gợi ý</Text>
              <Text style={styles.sub}>Nguyên liệu: {result.detectedIngredients.join(", ")}</Text>
              {result.recipes.map((r) => (
                <RecipeCard key={r.name} r={r} saved={isSaved(r)} onToggle={() => toggleSave(r)} />
              ))}
            </ScrollView>
          )}

          {screen === "saved" && (
            <ScrollView contentContainerStyle={styles.pad}>
              <Text style={styles.title}>Món đã lưu</Text>
              {saved.length === 0 && <Text style={styles.sub}>Chưa có món nào. Bấm ☆ ở món bạn thích.</Text>}
              {saved.map((r) => (
                <RecipeCard key={r.name} r={r} saved onToggle={() => toggleSave(r)} />
              ))}
            </ScrollView>
          )}
        </View>

        <View style={styles.tabs}>
          <Pressable
            style={styles.tab}
            onPress={() => setScreen(screen === "results" || screen === "home" ? screen : "home")}
          >
            <Text style={[styles.tabText, screen !== "saved" && styles.tabActive]}>🏠 Trang chủ</Text>
          </Pressable>
          <Pressable style={styles.tab} onPress={() => setScreen("saved")}>
            <Text style={[styles.tabText, screen === "saved" && styles.tabActive]}>
              ⭐ Đã lưu ({saved.length})
            </Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function RecipeCard({ r, saved, onToggle }: { r: Recipe; saved: boolean; onToggle: () => void }) {
  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <Text style={styles.cardTitle}>{r.name}</Text>
        <Pressable onPress={onToggle} hitSlop={10}>
          <Text style={{ fontSize: 24 }}>{saved ? "★" : "☆"}</Text>
        </Pressable>
      </View>
      <Text style={styles.meta}>
        ⏱ {r.timeMinutes} phút · {r.difficulty}
      </Text>
      {r.missing.length > 0 && <Text style={styles.missing}>Cần mua thêm: {r.missing.join(", ")}</Text>}
      {r.steps.map((s, i) => (
        <Text key={i} style={styles.step}>
          {i + 1}. {s}
        </Text>
      ))}
    </View>
  );
}

const GREEN = "#2e7d32";
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#fafaf5" },
  body: { flex: 1 },
  pad: { padding: 20, gap: 14 },
  title: { fontSize: 28, fontWeight: "700", color: "#1b1b1b" },
  sub: { fontSize: 15, color: "#666" },
  row: { flexDirection: "row", gap: 10 },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 12,
    backgroundColor: "#fff",
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
  },
  addBtn: { backgroundColor: GREEN, borderRadius: 12, paddingHorizontal: 18, justifyContent: "center" },
  addBtnText: { color: "#fff", fontWeight: "600" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { backgroundColor: "#e3f1e4", borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  chipText: { color: GREEN, fontWeight: "500" },
  outlineBtn: {
    borderWidth: 1.5,
    borderColor: GREEN,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: "center",
  },
  outlineText: { color: GREEN, fontWeight: "600", fontSize: 15 },
  photoWrap: { position: "relative" },
  photo: { width: "100%", height: 200, borderRadius: 12 },
  photoRemove: {
    position: "absolute",
    top: 8,
    right: 8,
    backgroundColor: "rgba(0,0,0,0.6)",
    borderRadius: 14,
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtn: {
    backgroundColor: GREEN,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: "center",
    marginTop: 6,
  },
  primaryText: { color: "#fff", fontSize: 17, fontWeight: "700" },
  back: { color: GREEN, fontSize: 16, fontWeight: "600" },
  card: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    gap: 6,
    borderWidth: 1,
    borderColor: "#eee",
  },
  cardHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  cardTitle: { fontSize: 19, fontWeight: "700", flex: 1, paddingRight: 8 },
  meta: { color: "#666" },
  missing: { color: "#b26a00" },
  step: { fontSize: 15, lineHeight: 21, color: "#333" },
  tabs: { flexDirection: "row", borderTopWidth: 1, borderColor: "#e5e5e5", backgroundColor: "#fff" },
  tab: { flex: 1, paddingVertical: 14, alignItems: "center" },
  tabText: { color: "#888", fontWeight: "600" },
  tabActive: { color: GREEN },
});
