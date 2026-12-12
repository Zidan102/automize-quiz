const GEMINI_API_KEY = "ISI_API_KEY_DI_SINI"; // Ganti dengan API Key Gemini Anda

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "CAPTURE_SCREEN") {
    const windowId = sender?.tab?.windowId;
    chrome.tabs.captureVisibleTab(windowId, { format: "png" }, (dataUrl) => {
      if (chrome.runtime.lastError) {
        sendResponse({ dataUrl: null, error: chrome.runtime.lastError.message });
        return;
      }
      sendResponse({ dataUrl });
    });
    return true;
  }

  if (request.action === "CAPTURE_AND_SOLVE") {
    handleSolve(request.resizedBase64)
      .then((data) => sendResponse({ success: true, data }))
      .catch((err) => sendResponse({ success: false, error: String(err?.message || err) }));
    return true;
  }
});

async function handleSolve(base64Jpeg) {
  if (!GEMINI_API_KEY || GEMINI_API_KEY.includes("ISI_API_KEY")) {
    throw new Error("API Key belum diisi di background.js");
  }

  const cleanBase64 = (base64Jpeg || "").replace(/^data:image\/jpeg;base64,/, "");
  if (!cleanBase64) {
    throw new Error("Gambar base64 kosong");
  }

const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{
        parts: [
          {
            text: `Baca soal dan pilihan ganda di gambar ini. Pilih satu jawaban yang paling benar.
Kembalikan HANYA JSON valid: {"optionIndex": 0, "answerText": "teks opsi"} (0=A, 1=B, 2=C, 3=D).`
          },
          {
            inline_data: {
              mime_type: "image/jpeg",
              data: cleanBase64
            }
          }
        ]
      }],
      generationConfig: {
        responseMimeType: "application/json"
      }
    })
  });

  const rawBody = await res.text();
  let json;
  try {
    json = JSON.parse(rawBody);
  } catch {
    throw new Error(`Response bukan JSON (HTTP ${res.status}): ${rawBody.slice(0, 180)}`);
  }

  if (!res.ok) {
    throw new Error(`Gemini HTTP ${res.status}: ${json?.error?.message || rawBody.slice(0, 180)}`);
  }

  const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    throw new Error(`candidates kosong: ${rawBody.slice(0, 180)}`);
  }

  return JSON.parse(rawText);
}