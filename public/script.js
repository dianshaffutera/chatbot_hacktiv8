const COMMON = ["telur","nasi","mie instan","ayam","bawang","cabai","tahu","tempe","sosis","keju","tomat","kentang"];
const form = document.getElementById("chat-form");
const input = document.getElementById("user-input");
const chatBox = document.getElementById("chat-box");
const button = form.querySelector("button");

// Riwayat percakapan {role, text}, dikirim ke /api/chat tiap turn dan disimpan di localStorage.
const STORE = "masakapa-chat";
const conversation = JSON.parse(localStorage.getItem(STORE) || "[]");
const saveChat = () => localStorage.setItem(STORE, JSON.stringify(conversation));

// Chip bahan: klik untuk menambah ke input.
const pantry = document.getElementById("pantry");
COMMON.forEach((name) => {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "chip";
  b.textContent = "+ " + name;
  b.onclick = () => {
    input.value = (input.value.trim() ? input.value.trim() + ", " : "") + name;
    input.focus();
  };
  pantry.appendChild(b);
});

// Konversi markdown ke HTML. Escape dulu biar aman, baru format bold/italic/code/heading/list.
function mdToHtml(md) {
  const esc = md.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const lines = esc.split("\n");
  let html = "", list = null; // list = 'ul' | 'ol' | null
  const inline = (s) => s
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*])\*(?!\s)(.+?)\*/g, "$1<em>$2</em>")
    .replace(/`(.+?)`/g, "<code>$1</code>");
  const closeList = () => { if (list) { html += `</${list}>`; list = null; } };

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) { closeList(); continue; }
    let m;
    if ((m = line.match(/^#{1,3}\s+(.*)/))) { closeList(); html += `<h3>${inline(m[1])}</h3>`; }
    else if ((m = line.match(/^\d+\.\s+(.*)/))) {
      if (list !== "ol") { closeList(); html += "<ol>"; list = "ol"; }
      html += `<li>${inline(m[1])}</li>`;
    } else if ((m = line.match(/^[-*]\s+(.*)/))) {
      if (list !== "ul") { closeList(); html += "<ul>"; list = "ul"; }
      html += `<li>${inline(m[1])}</li>`;
    } else { closeList(); html += `<p>${inline(line)}</p>`; }
  }
  closeList();
  return html;
}

function appendMessage(sender, text) {
  const div = document.createElement("div");
  div.className = "message " + sender;
  div.textContent = text;
  chatBox.appendChild(div);
  chatBox.scrollTop = chatBox.scrollHeight;
  return div;
}

// Render riwayat dari localStorage; kalau kosong tampilkan sapaan.
if (conversation.length) {
  conversation.forEach((m) => {
    if (m.role === "user") appendMessage("user", m.text);
    else appendMessage("bot", "").innerHTML = mdToHtml(m.text);
  });
} else {
  appendMessage("bot", "Halo! Punya bahan apa hari ini?\n\n- Ketik bahannya, atau klik chip di atas\n- Atau tekan tombol Foto untuk foto isi kulkas, nanti aku deteksi bahannya\n\nLalu klik Kirim, nanti kubikinin resepnya.");
}

// Tampilkan foto sebagai bubble user.
function appendImage(src) {
  const div = document.createElement("div");
  div.className = "message user";
  const img = document.createElement("img");
  img.src = src;
  img.className = "chat-img";
  div.appendChild(img);
  chatBox.appendChild(div);
  chatBox.scrollTop = chatBox.scrollHeight;
}

// Kirim conversation ke /api/chat dan render balasan resep.
async function requestRecipe() {
  button.disabled = true;
  const thinking = appendMessage("bot thinking", "Chef lagi mikir resep…");
  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ conversation }),
    });
    const data = await response.json();
    thinking.className = "message bot";
    if (data && data.result) {
      thinking.innerHTML = mdToHtml(data.result);
      conversation.push({ role: "model", text: data.result });
      saveChat();
    } else {
      thinking.textContent = data.error || "Sorry, no response received.";
    }
  } catch (err) {
    thinking.className = "message bot";
    thinking.textContent = "Failed to get response from server.";
    console.error(err);
  } finally {
    button.disabled = false;
    input.focus();
  }
}

// Upload foto -> tampil di chat -> deteksi bahan -> langsung dibuatkan resep.
const photoBtn = document.getElementById("photo-btn");
const photoInput = document.getElementById("photo-input");
photoBtn.onclick = () => photoInput.click();

photoInput.addEventListener("change", async () => {
  const file = photoInput.files[0];
  if (!file) return;
  photoInput.value = ""; // izinkan pilih foto sama lagi
  photoBtn.disabled = true;

  const dataUrl = await new Promise((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok(r.result);
    r.onerror = no;
    r.readAsDataURL(file);
  });
  appendImage(dataUrl);

  const detecting = appendMessage("bot thinking", "Menganalisa foto bahan…");
  try {
    const [meta, base64] = dataUrl.split(",");
    const mimeType = meta.match(/data:(.*?);/)[1];

    const response = await fetch("/api/detect", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image: base64, mimeType }),
    });
    const data = await response.json();
    detecting.className = "message bot";

    if (data && data.result && data.result.toLowerCase() !== "tidak terdeteksi") {
      detecting.textContent = `Aku lihat: ${data.result}`;
      const text = `Bahan dari foto: ${data.result}`;
      conversation.push({ role: "user", text });
      saveChat();
      await requestRecipe();
    } else {
      detecting.textContent = "Maaf, tidak ada bahan makanan yang kukenali di foto itu.";
    }
  } catch (err) {
    detecting.className = "message bot";
    detecting.textContent = "Gagal menganalisa foto.";
    console.error(err);
  } finally {
    photoBtn.disabled = false;
  }
});

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const text = input.value.trim();
  if (!text) return;
  input.value = "";

  appendMessage("user", text);
  conversation.push({ role: "user", text });
  saveChat();
  await requestRecipe();
});
