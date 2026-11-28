import * as pdfjsLib from 'pdfjs-dist';

// Configure local bundled worker for pdfjs-dist in Vite
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

export interface RenderedPdfPage {
  pageNumber: number;
  dataUrl: string;
  width: number;
  height: number;
  extractedText: string;
}

/**
 * Renders all pages of a PDF file into high-resolution PNG data URLs
 * and extracts text content per page using pdfjs-dist.
 */
export async function renderPdfPagesToImages(
  file: File,
  scale = 1.4
): Promise<RenderedPdfPage[]> {
  try {
    const arrayBuffer = await file.arrayBuffer();
    const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
    const pdf = await loadingTask.promise;
    const pages: RenderedPdfPage[] = [];

    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const viewport = page.getViewport({ scale });

      const canvas = document.createElement('canvas');
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const ctx = canvas.getContext('2d')!;

      await page.render({
        canvasContext: ctx,
        viewport
      }).promise;

      let textStr = '';
      try {
        const textContent = await page.getTextContent();
        textStr = textContent.items
          .map((item: any) => ('str' in item ? item.str : ''))
          .join(' ');
      } catch {
        textStr = '';
      }

      pages.push({
        pageNumber: i,
        dataUrl: canvas.toDataURL('image/jpeg', 0.88),
        width: Math.round(viewport.width),
        height: Math.round(viewport.height),
        extractedText: textStr
      });
    }

    return pages;
  } catch (err) {
    console.warn('Fallback PDF page preview used:', err);
    return [];
  }
}
