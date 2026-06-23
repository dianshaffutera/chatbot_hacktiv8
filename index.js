import "dotenv/config";
import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const GEMINI_MODEL = "gemini-2.5-flash";

app.use(cors());
app.use(express.json({ limit: "10mb" })); // muat foto bahan (base64)
app.use(express.static(path.join(__dirname, "public")));

// Persona chatbot: koki darurat dari isi kulkas.
const SYSTEM_INSTRUCTION = `Kamu "Chef Darurat", koki kreatif berbahasa Indonesia yang santai dan lucu.
Tugasmu: dari bahan yang user punya, usulkan SATU resep masakan yang realistis.
Format jawaban: nama masakan, bahan (tandai bahan tambahan yang mungkin perlu dibeli),
langkah singkat bernomor, lalu satu tips. Kalau bahan terlalu sedikit, tetap kasih ide
sederhana dan sebutkan bahan minimal yang perlu ditambah. Jawab hanya dalam Bahasa Indonesia
dan jangan bertele-tele.`;

app.post("/api/chat", async (req, res) => {
  const { conversation } = req.body;
  try {
    if (!Array.isArray(conversation)) throw new Error("conversation must be an array");

    // Ubah {role, text} -> format Gemini {role, parts:[{text}]}
    const contents = conversation.map(({ role, text }) => ({
      role,
      parts: [{ text }],
    }));

    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents,
      config: {
        temperature: 0.9, // kreatif: resep variatif
        topP: 0.95,
        topK: 40,
        systemInstruction: SYSTEM_INSTRUCTION,
      },
    });

    res.status(200).json({ result: response.text });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Deteksi bahan dari foto (Gemini multimodal). Body: { image: base64, mimeType }
app.post("/api/detect", async (req, res) => {
  const { image, mimeType } = req.body;
  try {
    if (!image || !mimeType) throw new Error("image dan mimeType wajib diisi");
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: [{
        role: "user",
        parts: [
          { inlineData: { mimeType, data: image } },
          { text: "Sebutkan bahan makanan yang terlihat di foto ini. Jawab HANYA daftar bahan dipisah koma, tanpa kalimat lain. Kalau tidak ada bahan makanan, jawab: tidak terdeteksi." },
        ],
      }],
      config: { temperature: 0.2 },
    });
    res.status(200).json({ result: response.text.trim() });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Chef Darurat running on http://localhost:${PORT}`));
