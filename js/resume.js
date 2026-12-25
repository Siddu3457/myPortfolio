// Draws resume.pdf on the page, so it can be read on phones too.
// It always shows the current resume.pdf: replace that file and this page updates.
const PDFJS = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/legacy/build/";
const pages = document.getElementById("resume-pages");
const status = document.getElementById("resume-status");

async function showResume() {
  const pdfjs = await import(PDFJS + "pdf.min.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = PDFJS + "pdf.worker.min.mjs";
  const pdf = await pdfjs.getDocument("resume.pdf").promise;

  for (let number = 1; number <= pdf.numPages; number++) {
    const page = await pdf.getPage(number);
    const viewport = page.getViewport({ scale: 2.5 }); // drawn large, so it stays sharp
    const canvas = document.createElement("canvas");
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    canvas.setAttribute("role", "img");
    // screen readers get the words of the page
    const text = await page.getTextContent();
    canvas.setAttribute("aria-label", text.items.map((item) => item.str).join(" "));
    await page.render({ canvasContext: canvas.getContext("2d"), viewport }).promise;
    pages.appendChild(canvas);
  }
  status.hidden = true;
}

showResume().catch(() => {
  status.innerHTML = 'The preview could not load. <a href="resume.pdf">Open the resume PDF</a>';
});
