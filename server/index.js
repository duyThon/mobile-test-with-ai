const express = require("express");
const cors = require("cors");
const Anthropic = require("@anthropic-ai/sdk");

const PORT = process.env.PORT || 3000;
const MODEL = process.env.CLAUDE_MODEL || "claude-sonnet-5-5";

if (!process.env.ANTHROPIC_API_KEY) {
  console.error("Thiếu ANTHROPIC_API_KEY. Copy .env.example thành .env và điền key.");
  process.exit(1);
}

const client = new Anthropic.default();
const app = express();
app.use(cors());
app.use(express.json({ limit: "15mb" })); // ảnh base64

const SYSTEM = `Bạn là đầu bếp gia đình Việt Nam. Người dùng cung cấp danh sách nguyên liệu (text) và/hoặc ảnh tủ lạnh/nguyên liệu.
Nhiệm vụ:
1. Nếu có ảnh, nhận diện các nguyên liệu thấy được.
2. Gộp với nguyên liệu người dùng nhập, rồi gợi ý đúng 3 món ăn phù hợp, ưu tiên món dễ nấu, dùng chủ yếu nguyên liệu đã có (được giả định có sẵn gia vị cơ bản).
Chỉ trả về JSON hợp lệ, KHÔNG kèm giải thích hay markdown, theo schema:
{
  "detectedIngredients": string[],   // toàn bộ nguyên liệu đã gộp (tiếng Việt)
  "recipes": [
    {
      "name": string,
      "timeMinutes": number,
      "difficulty": "Dễ" | "Vừa" | "Khó",
      "missing": string[],           // nguyên liệu cần mua thêm (có thể rỗng)
      "steps": string[]              // 3-6 bước ngắn gọn
    }
  ]
}
Nếu ảnh/văn bản không chứa nguyên liệu nào, trả về detectedIngredients rỗng và recipes rỗng.`;

function extractJson(text) {
  const cleaned = text.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1) throw new Error("AI không trả JSON");
  return JSON.parse(cleaned.slice(start, end + 1));
}

app.get("/health", (_req, res) => res.json({ ok: true }));

app.post("/suggest", async (req, res) => {
  try {
    const { ingredients = [], imageBase64, mediaType = "image/jpeg" } = req.body || {};
    if (!Array.isArray(ingredients) || (ingredients.length === 0 && !imageBase64)) {
      return res.status(400).json({ error: "Cần nhập nguyên liệu hoặc chọn ảnh." });
    }

    const content = [];
    if (imageBase64) {
      content.push({
        type: "image",
        source: { type: "base64", media_type: mediaType, data: imageBase64 },
      });
    }
    content.push({
      type: "text",
      text: ingredients.length
        ? `Nguyên liệu tôi nhập: ${ingredients.join(", ")}`
        : "Hãy nhận diện nguyên liệu trong ảnh và gợi ý món.",
    });

    const msg = await client.messages.create({
      model: MODEL,
      max_tokens: 2000,
      system: SYSTEM,
      messages: [{ role: "user", content }],
    });

    const text = msg.content.filter((b) => b.type === "text").map((b) => b.text).join("");
    res.json(extractJson(text));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message || "Lỗi server" });
  }
});

app.listen(PORT, "0.0.0.0", () => console.log(`Server chạy ở http://0.0.0.0:${PORT}`));
