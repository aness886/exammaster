declare module "pdfjs-dist/build/pdf.min.mjs" {
  type PdfTextItem = { str?: string; hasEOL?: boolean; transform?: number[] };
  type PdfPage = { getTextContent(): Promise<{ items: PdfTextItem[] }> };
  type PdfDocument = {
    numPages: number;
    getPage(pageNumber: number): Promise<PdfPage>;
  };
  type PdfLoadingTask = {
    promise: Promise<PdfDocument>;
    destroy(): Promise<void>;
  };

  export const GlobalWorkerOptions: { workerSrc: string };
  export function getDocument(params: { data: ArrayBuffer }): PdfLoadingTask;
}
