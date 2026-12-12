// Helper: Resize gambar di canvas biar ringan & cepat
function resizeImage(dataUrl, maxWidth = 1024, quality = 0.7) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxWidth / img.width);
      const canvas = document.createElement("canvas");
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;

      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/jpeg", quality));
    };
    img.src = dataUrl;
  });
}

// Helper: Klik aman untuk Vue/React
function triggerClick(el) {
  if (!el) return;
  el.click();
  el.dispatchEvent(new Event("change", { bubbles: true }));
  el.dispatchEvent(new Event("input", { bubbles: true }));
}

// Jalankan 1 siklus soal
async function runSingleStep() {
  console.log("[QuizHelper] Mengambil screenshot...");
  const { dataUrl } = await chrome.runtime.sendMessage({ action: "CAPTURE_SCREEN" });
  const resizedBase64 = await resizeImage(dataUrl, 1024, 0.7);

  console.log("[QuizHelper] Mengirim ke AI...");
  const res = await chrome.runtime.sendMessage({
    action: "CAPTURE_AND_SOLVE",
    resizedBase64
  });

  if (!res.success) {
    console.error("[QuizHelper] Gagal:", res.error);
    return;
  }

  const { optionIndex, answerText } = res.data;
  console.log("[QuizHelper] Jawaban AI:", optionIndex, answerText);

  // Cari radio button di halaman berdasarkan urutan index
  const radios = Array.from(document.querySelectorAll('input[type="radio"]'));
  if (radios[optionIndex]) {
    triggerClick(radios[optionIndex]);
  }

  // Jeda 2 detik sebelum klik Next
  setTimeout(() => {
    const nextBtn = Array.from(document.querySelectorAll("button, a"))
      .find(el => /selanjutnya|next/i.test(el.innerText.trim()));

    // Pengaman: berhenti kalau tombolnya Selesai/Kumpulkan
    const finishBtn = Array.from(document.querySelectorAll("button, a"))
      .find(el => /selesai|kumpulkan|submit|finish/i.test(el.innerText.trim()));

    if (nextBtn) {
      nextBtn.click();
      // Ulangi siklus setelah halaman soal berikutnya termuat (jeda 2.5 detik)
      setTimeout(runSingleStep, 2500);
    } else if (finishBtn) {
      console.log("[QuizHelper] Sudah di nomor terakhir. Silakan cek & submit manual.");
    }
  }, 2000);
}

// Shortcut keyboard: Tekan Alt + S untuk mulai jalan otomatis
document.addEventListener("keydown", (e) => {
  if (e.altKey && e.key.toLowerCase() === "s") {
    runSingleStep();
  }
});