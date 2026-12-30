import { randomUUID } from "node:crypto";
import { Readable } from "node:stream";
import { createInflateRaw } from "node:zlib";
import { DeleteObjectCommand, PutObjectCommand, S3Client, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import mammoth from "mammoth";

export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;
const MAX_EXTRACTED_CHARS = 100_000;
const BUCKET = "church-lesson-documents";

export class DocumentError extends Error {}

export type ExtractedSection = { id: string; title: string; body: string; scriptureReferences: string[]; orderIndex: number };

function storage() {
  if (!process.env.AWS_ENDPOINT_URL_S3 || !process.env.AWS_REGION ||
      !process.env.AWS_ACCESS_KEY_ID || !process.env.AWS_SECRET_ACCESS_KEY) {
    throw new Error("Private lesson storage is not configured on this backend");
  }
  return new S3Client({ endpoint: process.env.AWS_ENDPOINT_URL_S3,
    region: process.env.AWS_REGION, forcePathStyle: true });
}

/** Read multipart bytes with a hard cap before parsing untrusted form data. */
export async function boundedFormData(request: Request): Promise<FormData> {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("multipart/form-data;")) throw new DocumentError("Upload a PDF or DOCX file");
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_DOCUMENT_BYTES + 64_000) throw new DocumentError("Document exceeds the 10 MB limit");
  const reader = request.body?.getReader();
  if (!reader) throw new DocumentError("Upload body is empty");
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > MAX_DOCUMENT_BYTES + 64_000) throw new DocumentError("Document exceeds the 10 MB limit");
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  return new Response(new Blob(chunks), { headers: { "content-type": contentType } }).formData();
}

/** Bound actual ZIP expansion, since untrusted central-directory sizes can lie. */
async function checkDocxArchive(bytes: Buffer) {
  const end = bytes.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (end < 0 || end + 22 > bytes.length) throw new DocumentError("Invalid DOCX archive");
  const count = bytes.readUInt16LE(end + 10);
  let offset = bytes.readUInt32LE(end + 16);
  let expanded = 0;
  let hasDocument = false;
  let hasContentTypes = false;
  const deadline = Date.now() + 10_000;
  if (count < 1 || count > 500 || offset >= end) throw new DocumentError("DOCX archive is too complex");
  for (let i = 0; i < count; i++) {
    if (offset + 46 > end || bytes.readUInt32LE(offset) !== 0x02014b50) throw new DocumentError("Invalid DOCX archive");
    const flags = bytes.readUInt16LE(offset + 8);
    const method = bytes.readUInt16LE(offset + 10);
    const compressedSize = bytes.readUInt32LE(offset + 20);
    const size = bytes.readUInt32LE(offset + 24);
    const nameLength = bytes.readUInt16LE(offset + 28);
    const extraLength = bytes.readUInt16LE(offset + 30);
    const commentLength = bytes.readUInt16LE(offset + 32);
    if (flags & 1 || ![0, 8].includes(method) || size === 0xffffffff || compressedSize === 0xffffffff ||
      size > 20_000_000 || expanded + size > 25_000_000) throw new DocumentError("DOCX archive is unsupported or too large");
    const name = bytes.toString("utf8", offset + 46, offset + 46 + nameLength);
    if (name === "word/document.xml") hasDocument = true;
    if (name === "[Content_Types].xml") hasContentTypes = true;
    if (name.toLowerCase().includes("vbaproject")) throw new DocumentError("Macro-enabled documents are not supported");
    const local = bytes.readUInt32LE(offset + 42);
    if (local + 30 > bytes.length || bytes.readUInt32LE(local) !== 0x04034b50) throw new DocumentError("Invalid DOCX archive");
    const dataStart = local + 30 + bytes.readUInt16LE(local + 26) + bytes.readUInt16LE(local + 28);
    if (dataStart + compressedSize > bytes.length) throw new DocumentError("Invalid DOCX archive");
    const compressed = bytes.subarray(dataStart, dataStart + compressedSize);
    let actual = 0;
    if (method === 0) actual = compressed.length;
    else {
      const remaining = deadline - Date.now();
      if (remaining <= 0) throw new DocumentError("DOCX extraction timed out");
      const inflater = Readable.from([compressed]).pipe(createInflateRaw());
      const timer = setTimeout(() => inflater.destroy(new DocumentError("DOCX extraction timed out")), remaining);
      try {
        for await (const chunk of inflater) {
          actual += (chunk as Buffer).length;
          if (actual > 20_000_000 || expanded + actual > 25_000_000) {
            inflater.destroy();
            throw new DocumentError("DOCX expands beyond the safe limit");
          }
        }
      } catch (error) {
        if (error instanceof DocumentError) throw error;
        throw new DocumentError("Invalid DOCX archive");
      } finally { clearTimeout(timer); }
    }
    if (actual !== size) throw new DocumentError("DOCX archive size mismatch");
    expanded += actual;
    offset += 46 + nameLength + extraLength + commentLength;
  }
  if (!hasDocument || !hasContentTypes) throw new DocumentError("DOCX document content is missing");
}

function sectionsFromText(text: string): ExtractedSection[] {
  const paragraphs = text.replace(/\r/g, "").split(/\n\s*\n|\n/).map((part) => part.trim()).filter(Boolean);
  if (!paragraphs.length) throw new DocumentError("No readable text found. This may be a scanned document; enter the lesson manually.");
  const groups: string[][] = [];
  for (const paragraph of paragraphs) {
    if (!groups.length || groups[groups.length - 1].length >= 5) groups.push([]);
    groups[groups.length - 1].push(paragraph);
  }
  if (groups.length > 100) throw new DocumentError("Document has too many sections; shorten it before import");
  return groups.map((group, orderIndex) => ({ id: randomUUID(), title: `Section ${orderIndex + 1}`,
    body: group.join("\n\n"), scriptureReferences: [], orderIndex }));
}

/** Validate file identity, extract only plain text, and keep its reading order for human review. */
export async function extractDocument(file: File) {
  if (!file.size || file.size > MAX_DOCUMENT_BYTES) throw new DocumentError("Document must be between 1 byte and 10 MB");
  const name = file.name.replace(/[\\/\u0000-\u001f]/g, "_").slice(0, 255);
  const extension = name.toLowerCase().split(".").pop();
  const bytes = Buffer.from(await file.arrayBuffer());
  if (extension === "doc") throw new DocumentError("Legacy .doc is unsupported. Save the file as .docx and retry.");
  let text = "";
  let mediaType: string;
  if (extension === "pdf" && file.type === "application/pdf" && bytes.subarray(0, 5).toString() === "%PDF-") {
    mediaType = "application/pdf";
    const task = getDocument({ data: new Uint8Array(bytes), useSystemFonts: false, stopAtErrors: true });
    try {
      const pdf = await task.promise;
      if (pdf.numPages > 50) throw new DocumentError("PDF exceeds the 50-page limit");
      const pages: string[] = [];
      for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
        const page = await pdf.getPage(pageNumber);
        const content = await page.getTextContent();
        pages.push(content.items.map((item) => "str" in item ? item.str : "").join(" "));
        if (pages.join("\n").length > MAX_EXTRACTED_CHARS) throw new DocumentError("Document text exceeds the lesson limit");
      }
      text = pages.join("\n\n");
    } catch (error) {
      if (error instanceof DocumentError) throw error;
      throw new DocumentError("Could not read this PDF. Try a text-based PDF or enter the lesson manually.");
    } finally { await task.destroy(); }
  } else if (extension === "docx" &&
      (file.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" || file.type === "application/octet-stream") &&
      bytes.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04]))) {
    mediaType = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    await checkDocxArchive(bytes);
    try { text = (await mammoth.extractRawText({ buffer: bytes })).value; }
    catch { throw new DocumentError("Could not read this DOCX file. Save it again as .docx and retry."); }
  } else throw new DocumentError("Unsupported or invalid file. Upload a genuine PDF or DOCX document.");
  if (text.length > MAX_EXTRACTED_CHARS) throw new DocumentError("Document text exceeds the lesson limit");
  return { bytes, name, mediaType, sections: sectionsFromText(text) };
}

export async function uploadOriginal(churchId: string, lessonId: string, bytes: Buffer, mediaType: string) {
  const key = `churches/${churchId}/lessons/${lessonId}/${randomUUID()}`;
  await storage().send(new PutObjectCommand({ Bucket: BUCKET, Key: key, Body: bytes,
    ContentType: mediaType, ContentDisposition: "attachment" }));
  return key;
}

export async function deleteOriginal(key: string) {
  await storage().send(new DeleteObjectCommand({ Bucket: BUCKET, Key: key }));
}

export async function signedDownload(key: string) {
  return getSignedUrl(storage(), new GetObjectCommand({ Bucket: BUCKET, Key: key }), { expiresIn: 300 });
}
