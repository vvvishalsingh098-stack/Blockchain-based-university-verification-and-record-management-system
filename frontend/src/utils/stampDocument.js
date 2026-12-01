function dataUrlToBytes(dataUrl) {
  const encoded = dataUrl.split(",")[1];
  if (!encoded) throw new Error("QR image data is invalid.");
  return Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0));
}

function loadImage(source) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Unable to decode the image for QR stamping."));
    image.src = source;
  });
}

async function stampPdf(file, qrDataUrl) {
  const { PDFDocument, rgb, StandardFonts } = await import("pdf-lib");
  const pdf = await PDFDocument.load(await file.arrayBuffer());
  const pages = pdf.getPages();
  if (pages.length === 0) throw new Error("The PDF has no pages to stamp.");

  const page = pages[pages.length - 1];
  const { width, height } = page.getSize();
  const scale = Math.min(1, (width - 24) / 166, (height - 24) / 190);
  if (scale <= 0) throw new Error("The final PDF page is too small to stamp.");
  const qrSize = 150 * scale;
  const padding = 8 * scale;
  const captionHeight = 16 * scale;
  const boxWidth = qrSize + padding * 2;
  const boxHeight = qrSize + padding * 2 + captionHeight;
  const x = width - boxWidth - 12 * scale;
  const y = 12 * scale;
  const qrImage = await pdf.embedPng(dataUrlToBytes(qrDataUrl));
  const font = await pdf.embedFont(StandardFonts.Helvetica);

  page.drawRectangle({
    x,
    y,
    width: boxWidth,
    height: boxHeight,
    color: rgb(1, 1, 1),
    borderColor: rgb(0.82, 0.86, 0.9),
    borderWidth: 0.5 * scale,
  });
  page.drawImage(qrImage, {
    x: x + padding,
    y: y + padding + captionHeight,
    width: qrSize,
    height: qrSize,
  });
  page.drawText("Scan to verify - UniChain Records", {
    x: x + padding,
    y: y + 4 * scale,
    size: 7 * scale,
    font,
    color: rgb(0.06, 0.14, 0.25),
  });

  return new Blob([await pdf.save()], { type: "application/pdf" });
}

async function stampImage(file, qrDataUrl) {
  const originalUrl = URL.createObjectURL(file);
  try {
    const [image, qr] = await Promise.all([
      loadImage(originalUrl),
      loadImage(qrDataUrl),
    ]);
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Unable to prepare the image for QR stamping.");
    context.drawImage(image, 0, 0);

    const margin = Math.max(8, Math.round(Math.min(canvas.width, canvas.height) * 0.025));
    const qrSize = Math.min(
      150,
      Math.max(64, Math.round(Math.min(canvas.width, canvas.height) * 0.25)),
      canvas.width - margin * 2,
      canvas.height - margin * 2
    );
    if (qrSize < 48) throw new Error("This image is too small for a readable QR stamp.");

    const padding = Math.max(6, Math.round(qrSize * 0.06));
    const boxSize = qrSize + padding * 2;
    const x = canvas.width - boxSize - margin;
    const y = canvas.height - boxSize - margin;
    context.fillStyle = "#ffffff";
    context.fillRect(x, y, boxSize, boxSize);
    context.drawImage(qr, x + padding, y + padding, qrSize, qrSize);

    const type = file.type === "image/jpeg" ? "image/jpeg" : "image/png";
    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob(
        (result) => result ? resolve(result) : reject(new Error("Unable to export stamped image.")),
        type,
        0.94
      );
    });
    return blob;
  } finally {
    URL.revokeObjectURL(originalUrl);
  }
}

export async function stampDocumentWithQr(file, qrDataUrl) {
  if (file.type === "application/pdf") return stampPdf(file, qrDataUrl);
  if (file.type === "image/png" || file.type === "image/jpeg") {
    return stampImage(file, qrDataUrl);
  }
  return null;
}
