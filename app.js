// === TAB SWITCHING ===
const tabs = document.querySelectorAll(".tab");
const panels = document.querySelectorAll(".panel");
let html5QrCode = null;
let isCameraRunning = false;

tabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    tabs.forEach((t) => t.classList.remove("active"));
    panels.forEach((p) => p.classList.remove("active"));
    tab.classList.add("active");
    document.getElementById(`${tab.dataset.tab}-panel`).classList.add("active");

    if (tab.dataset.tab !== "read" && isCameraRunning) {
      stopCamera();
    }
  });
});

// === QR CODE GENERATOR ===
const contentType = document.getElementById("content-type");
const qrCanvas = document.getElementById("qr-canvas");
const payloadPreview = document.getElementById("payload-preview");

const qr = new QRious({
  element: qrCanvas,
  size: 512,
  value: "https://example.com",
});

function buildPayload() {
  const type = contentType.value;
  if (type === "wifi") {
    const ssid = document.getElementById("wifi-ssid").value.trim();
    const pass = document.getElementById("wifi-pass").value;
    const enc = document.getElementById("wifi-enc").value;
    return `WIFI:T:${enc};S:${ssid};P:${pass};;`;
  }
  if (type === "email") {
    const to = document.getElementById("email-to").value.trim();
    const subject = encodeURIComponent(document.getElementById("email-subject").value);
    const body = encodeURIComponent(document.getElementById("email-body").value);
    return `mailto:${to}?subject=${subject}&body=${body}`;
  }
  return document.getElementById("qr-text").value || " ";
}

function updateQR() {
  const payload = buildPayload();
  qr.set({
    value: payload,
    size: Number(document.getElementById("qr-size").value),
    foreground: document.getElementById("fg-color").value,
    background: document.getElementById("bg-color").value,
    level: document.getElementById("ec-level").value,
  });
  payloadPreview.textContent = payload.trim() ? `Payload: ${payload}` : "Enter content to generate";
}

contentType.addEventListener("change", () => {
  document.querySelectorAll(".input-group").forEach((g) => g.classList.add("hidden"));
  document.getElementById(`input-${contentType.value}`).classList.remove("hidden");
  updateQR();
});

document.querySelectorAll("#create-panel input, #create-panel textarea, #create-panel select")
  .forEach((el) => el.addEventListener("input", updateQR));

document.getElementById("download-btn").addEventListener("click", () => {
  const link = document.createElement("a");
  link.download = "qrcode.png";
  link.href = qrCanvas.toDataURL("image/png");
  link.click();
});

document.getElementById("copy-payload-btn").addEventListener("click", async () => {
  await navigator.clipboard.writeText(buildPayload());
  alert("Payload copied to clipboard!");
});

updateQR();

// === QR CODE READER (IMAGE UPLOAD) ===
const fileInput = document.getElementById("file-input");
const dropzone = document.getElementById("dropzone");
const uploadCanvas = document.getElementById("upload-canvas");
const uploadCtx = uploadCanvas.getContext("2d");

function decodeImageFile(file) {
  const reader = new FileReader();
  reader.onload = (e) => {
    const img = new Image();
    img.onload = () => {
      uploadCanvas.width = img.width;
      uploadCanvas.height = img.height;
      uploadCtx.drawImage(img, 0, 0);
      uploadCanvas.classList.remove("hidden");

      const imageData = uploadCtx.getImageData(0, 0, img.width, img.height);
      const code = jsQR(imageData.data, imageData.width, imageData.height);

      if (code) {
        drawBox(code.location);
        showResult(code.data);
      } else {
        showResult("No QR code detected in this image.", true);
      }
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

function drawBox(loc) {
  uploadCtx.beginPath();
  uploadCtx.moveTo(loc.topLeftCorner.x, loc.topLeftCorner.y);
  uploadCtx.lineTo(loc.topRightCorner.x, loc.topRightCorner.y);
  uploadCtx.lineTo(loc.bottomRightCorner.x, loc.bottomRightCorner.y);
  uploadCtx.lineTo(loc.bottomLeftCorner.x, loc.bottomLeftCorner.y);
  uploadCtx.closePath();
  uploadCtx.lineWidth = 4;
  uploadCtx.strokeStyle = "#16a34a";
  uploadCtx.stroke();
}

fileInput.addEventListener("change", (e) => {
  if (e.target.files[0]) decodeImageFile(e.target.files[0]);
});

dropzone.addEventListener("dragover", (e) => {
  e.preventDefault();
  dropzone.classList.add("dragover");
});

dropzone.addEventListener("dragleave", () => dropzone.classList.remove("dragover"));

dropzone.addEventListener("drop", (e) => {
  e.preventDefault();
  dropzone.classList.remove("dragover");
  if (e.dataTransfer.files[0]) decodeImageFile(e.dataTransfer.files[0]);
});

// === QR CODE READER (LIVE CAMERA) ===
const startCamBtn = document.getElementById("start-cam-btn");
const stopCamBtn = document.getElementById("stop-cam-btn");
const cameraStatus = document.getElementById("camera-status");

async function startCamera() {
  try {
    html5QrCode = new Html5Qrcode("camera-reader");
    await html5QrCode.start(
      { facingMode: "environment" },
      { fps: 10, qrbox: { width: 220, height: 220 } },
      (decodedText) => {
        showResult(decodedText);
        stopCamera();
      }
    );
    isCameraRunning = true;
    startCamBtn.disabled = true;
    stopCamBtn.disabled = false;
    cameraStatus.textContent = "Scanning... Point your camera at a QR code.";
  } catch (err) {
    cameraStatus.textContent = `Camera error: ${err}`;
  }
}

async function stopCamera() {
  if (html5QrCode && isCameraRunning) {
    await html5QrCode.stop();
    html5QrCode.clear();
  }
  isCameraRunning = false;
  startCamBtn.disabled = false;
  stopCamBtn.disabled = true;
  cameraStatus.textContent = "";
}

startCamBtn.addEventListener("click", startCamera);
stopCamBtn.addEventListener("click", stopCamera);

// === DISPLAY DECODED RESULT ===
const resultCard = document.getElementById("result-card");
const resultType = document.getElementById("result-type");
const resultOutput = document.getElementById("result-output");
const openLinkBtn = document.getElementById("open-link-btn");

function showResult(text, isError = false) {
  resultCard.classList.remove("hidden");
  resultOutput.textContent = text;
  openLinkBtn.classList.add("hidden");

  if (isError) {
    resultType.textContent = "ERROR";
    return;
  }

  if (/^https?:\/\//i.test(text)) {
    resultType.textContent = "URL";
    openLinkBtn.href = text;
    openLinkBtn.classList.remove("hidden");
  } else if (text.startsWith("WIFI:")) {
    resultType.textContent = "WI-FI";
  } else if (text.startsWith("mailto:")) {
    resultType.textContent = "EMAIL";
  } else {
    resultType.textContent = "TEXT";
  }
}

document.getElementById("copy-result-btn").addEventListener("click", async () => {
  await navigator.clipboard.writeText(resultOutput.textContent);
  alert("Decoded text copied!");
});
