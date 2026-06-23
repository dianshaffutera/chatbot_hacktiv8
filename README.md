# Masak Apa? Chef Darurat

Final Project AI Productivity and AI API Integration for Developers (Hacktiv8).

Chatbot berbasis Google Gemini 2.5 Flash yang mengubah bahan sisa di kulkas jadi satu resep masakan.

## Use case & parameter kreatif

- **Use case:** asisten dapur. User menyebut bahan yang ada, bot mengusulkan resep lengkap dengan langkah dan tips.
- **Persona (System Instruction):** "Chef Darurat", gaya santai, jawab hanya dalam Bahasa Indonesia.
- **Parameter:** `temperature 0.9`, `topP 0.95`, `topK 40` supaya resep lebih variatif.
- **Fitur tambahan:** memory percakapan multi-turn, chip bahan sekali klik, upload foto isi kulkas untuk deteksi bahan otomatis, dan riwayat chat tersimpan di localStorage.

## Menjalankan

```bash
npm install
cp .env.example .env   # isi GEMINI_API_KEY dari https://aistudio.google.com/apikey
npm start              # http://localhost:3000
```

## Arsitektur

- `index.js`: backend Node.js + Express. Endpoint `POST /api/chat` untuk resep dan `POST /api/detect` untuk deteksi bahan dari foto. API key disimpan di backend.
- `public/`: frontend Vanilla JS (`index.html`, `style.css`, `script.js`).
