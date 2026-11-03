import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';

const MAX_FILE_SIZE = 20 * 1024 * 1024;
const MAX_PDF_PAGES = 150;

export async function readSyllabusFile(file: File): Promise<string> {
  if (file.size > MAX_FILE_SIZE)
    throw new Error('Please use a file up to 20 MB.');
  if (/\.txt$/i.test(file.name)) return file.text();
  if (!/\.pdf$/i.test(file.name)) throw new Error('Choose a PDF or TXT file.');

  // PDF.js is a separate, lazy-loaded chunk so normal calendar startup stays small.
  const { getDocument, GlobalWorkerOptions } =
    await import('pdfjs-dist/legacy/build/pdf.mjs');
  GlobalWorkerOptions.workerSrc = workerUrl;
  const assetBase = new URL(import.meta.env.BASE_URL, document.baseURI);
  const task = getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    useWasm: false,
    cMapUrl: new URL('vendor/pdf/cmaps/', assetBase).href,
    cMapPacked: true,
    standardFontDataUrl: new URL('vendor/pdf/standard_fonts/', assetBase).href,
  });

  try {
    const pdf = await task.promise;
    if (pdf.numPages > MAX_PDF_PAGES)
      throw new Error('Please use a PDF with 150 pages or fewer.');
    const pages: string[] = [];
    for (let number = 1; number <= pdf.numPages; number += 1) {
      const page = await pdf.getPage(number);
      const content = await page.getTextContent();
      const rows = new Map<number, { x: number; text: string }[]>();
      for (const item of content.items) {
        if (!('str' in item)) continue;
        const transform = item.transform as readonly unknown[];
        const x = typeof transform[4] === 'number' ? transform[4] : 0;
        const y =
          Math.round(
            (typeof transform[5] === 'number' ? transform[5] : 0) / 3,
          ) * 3;
        const row = rows.get(y) ?? [];
        row.push({ x, text: item.str });
        rows.set(y, row);
      }
      pages.push(
        [...rows]
          .sort(([a], [b]) => b - a)
          .map(([, row]) =>
            row
              .sort((a, b) => a.x - b.x)
              .map((item) => item.text)
              .join(' '),
          )
          .join('\n'),
      );
      page.cleanup();
    }
    const text = pages.join('\n');
    if (!text.trim()) {
      throw new Error(
        'This PDF has no readable text. Use a text-based export or paste the schedule. Image-only scans need OCR.',
      );
    }
    return text;
  } finally {
    await task.destroy();
  }
}
