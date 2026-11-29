import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

export function isPdfFile(file) {
  return file.type === "application/pdf" || file.name.toLocaleLowerCase().endsWith(".pdf");
}

export function isSupportedReceiptFile(file) {
  return isPdfFile(file) || file.type.startsWith("image/");
}

function textContentToText(content) {
  const lines = [];
  let line = [];
  let previousY = null;
  for (const item of content.items) {
    const y = item.transform?.[5];
    if (previousY !== null && Number.isFinite(y) && Math.abs(y - previousY) > 2 && line.length) {
      lines.push(line.join(" "));
      line = [];
    }
    if (item.str) line.push(item.str);
    if (item.hasEOL && line.length) {
      lines.push(line.join(" "));
      line = [];
    }
    if (Number.isFinite(y)) previousY = y;
  }
  if (line.length) lines.push(line.join(" "));
  return lines.join("\n");
}

function ensureActive(shouldContinue) {
  if (!shouldContinue()) {
    const error = new Error("Распознавание отменено");
    error.name = "AbortError";
    throw error;
  }
}

async function recognizeImage(image, onProgress, shouldContinue) {
  const { recognize } = await import("tesseract.js");
  ensureActive(shouldContinue);
  return recognize(image, "rus+eng", {
    logger: message => {
      if (message.status === "recognizing text") onProgress({ progress: message.progress || 0 });
    },
  });
}

async function renderPage(page, scale = 1) {
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  await page.render({ canvas, canvasContext: canvas.getContext("2d"), viewport }).promise;
  return canvas;
}

async function readPdf(file, onProgress, shouldContinue) {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
  const loadingTask = pdfjs.getDocument({ data: await file.arrayBuffer() });
  const document = await loadingTask.promise;
  try {
    const firstPage = await document.getPage(1);
    ensureActive(shouldContinue);
    const previewCanvas = await renderPage(firstPage, 1.2);
    const preview = previewCanvas.toDataURL("image/jpeg", 0.9);
    previewCanvas.width = 0;
    previewCanvas.height = 0;
    firstPage.cleanup();

    const textPages = [];
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
      ensureActive(shouldContinue);
      onProgress({ stage: "text", page: pageNumber, pages: document.numPages });
      const page = await document.getPage(pageNumber);
      const content = await page.getTextContent();
      textPages.push(textContentToText(content));
      page.cleanup();
    }
    const extractedText = textPages.join("\n").trim();
    if (extractedText.length >= 40) return { text: extractedText, preview };

    const ocrPages = [];
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
      ensureActive(shouldContinue);
      onProgress({ stage: "render", page: pageNumber, pages: document.numPages });
      const page = await document.getPage(pageNumber);
      const canvas = await renderPage(page, 2);
      ensureActive(shouldContinue);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("Не удалось преобразовать страницу PDF в изображение");
      onProgress({ stage: "ocr", page: pageNumber, pages: document.numPages });
      const result = await recognizeImage(blob, progress => {
        onProgress({ ...progress, stage: "ocr", page: pageNumber, pages: document.numPages });
      }, shouldContinue);
      ocrPages.push(result.data.text);
      canvas.width = 0;
      canvas.height = 0;
      page.cleanup();
    }
    return { text: ocrPages.join("\n").trim(), preview };
  } finally {
    await loadingTask.destroy();
  }
}

export async function readReceiptDocument(file, { onProgress = () => {}, shouldContinue = () => true } = {}) {
  if (!isSupportedReceiptFile(file)) throw new Error("Выберите изображение или PDF-файл");
  if (isPdfFile(file)) return readPdf(file, onProgress, shouldContinue);
  onProgress({ stage: "ocr", page: 1, pages: 1 });
  const result = await recognizeImage(file, onProgress, shouldContinue);
  return { text: result.data.text, preview: null };
}
