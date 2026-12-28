/**
 * Layoff-Proof Career Check — CV text extraction (server-only).
 *
 * PDF uses unpdf, a serverless-friendly pdf.js build with no native
 * dependencies. It is imported lazily inside extractPdfText, never at
 * module top level: the previous pdf-parse import (pdfjs-dist +
 * @napi-rs/canvas native binary) crashed the submit route at import time
 * on Vercel, so every submission returned a 500 HTML page before any
 * validation ran (28 Dec 2026). A lazy import keeps any future parser
 * load failure inside the try/catch, where it becomes a clear JSON
 * error instead of taking the whole endpoint down.
 *
 * DOCX has no parser dependency in the repo and none is added here: a .docx
 * is a zip, so word/document.xml is located via the zip central directory
 * and inflated with Node's zlib, then tags are stripped to plain text.
 */
import { inflateRawSync } from 'node:zlib';

/** Below this many characters the file is treated as unreadable. */
const MIN_TEXT_CHARS = 200;
/** Refuse absurd decompressed sizes (zip-bomb guard). */
const MAX_DOCUMENT_XML_BYTES = 20 * 1024 * 1024;

export type CvKind = 'pdf' | 'docx';

function detectKind(buffer: Buffer, fileName: string, mime: string): CvKind {
  const lowerName = fileName.toLowerCase();
  const lowerMime = mime.toLowerCase();
  const isPdfMagic = buffer.length >= 4 && buffer.subarray(0, 4).toString('latin1') === '%PDF';
  const isZipMagic =
    buffer.length >= 4 && buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04;

  if (lowerMime === 'application/pdf' || lowerName.endsWith('.pdf')) {
    if (!isPdfMagic) {
      throw new Error('This file does not look like a valid PDF. Please upload your CV as a PDF or DOCX file.');
    }
    return 'pdf';
  }
  if (
    lowerMime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    lowerName.endsWith('.docx')
  ) {
    if (!isZipMagic) {
      throw new Error('This file does not look like a valid DOCX file. Please upload your CV as a PDF or DOCX file.');
    }
    return 'docx';
  }
  if (isPdfMagic) return 'pdf';
  if (isZipMagic) return 'docx';
  throw new Error('Unsupported file type. Please upload your CV as a PDF or DOCX file.');
}

async function extractPdfText(buffer: Buffer): Promise<string> {
  try {
    const { extractText, getDocumentProxy } = await import('unpdf');
    const pdf = await getDocumentProxy(new Uint8Array(buffer));
    const { text } = await extractText(pdf, { mergePages: true });
    return text ?? '';
  } catch (error) {
    // Detailed cause for the server log / admin; user sees the safe text.
    console.error(
      '[layoff-proof] PDF parse failed:',
      error instanceof Error ? `${error.name}: ${error.message}` : error,
    );
    throw new Error(
      'We could not read this PDF. It may be password-protected or damaged — please upload an unprotected PDF or a DOCX file.',
    );
  }
}

interface ZipEntry {
  name: string;
  compressionMethod: number;
  compressedSize: number;
  uncompressedSize: number;
  localHeaderOffset: number;
}

/** Parse the zip central directory (located via the end-of-central-directory record). */
function readCentralDirectory(buffer: Buffer): ZipEntry[] {
  const EOCD_SIGNATURE = 0x06054b50;
  const CENTRAL_SIGNATURE = 0x02014b50;
  // EOCD is at least 22 bytes, plus an optional comment of up to 64KB.
  const searchStart = Math.max(0, buffer.length - (22 + 0xffff));
  let eocdOffset = -1;
  for (let i = buffer.length - 22; i >= searchStart; i--) {
    if (buffer.readUInt32LE(i) === EOCD_SIGNATURE) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) {
    throw new Error('This DOCX file appears to be damaged. Please re-save it and upload again.');
  }

  const entryCount = buffer.readUInt16LE(eocdOffset + 10);
  let offset = buffer.readUInt32LE(eocdOffset + 16);
  const entries: ZipEntry[] = [];

  for (let i = 0; i < entryCount; i++) {
    if (offset + 46 > buffer.length || buffer.readUInt32LE(offset) !== CENTRAL_SIGNATURE) {
      throw new Error('This DOCX file appears to be damaged. Please re-save it and upload again.');
    }
    const compressionMethod = buffer.readUInt16LE(offset + 10);
    const compressedSize = buffer.readUInt32LE(offset + 20);
    const uncompressedSize = buffer.readUInt32LE(offset + 24);
    const nameLength = buffer.readUInt16LE(offset + 28);
    const extraLength = buffer.readUInt16LE(offset + 30);
    const commentLength = buffer.readUInt16LE(offset + 32);
    const localHeaderOffset = buffer.readUInt32LE(offset + 42);
    const name = buffer.subarray(offset + 46, offset + 46 + nameLength).toString('utf8');
    entries.push({ name, compressionMethod, compressedSize, uncompressedSize, localHeaderOffset });
    offset += 46 + nameLength + extraLength + commentLength;
  }
  return entries;
}

function readZipEntry(buffer: Buffer, entry: ZipEntry): Buffer {
  const LOCAL_SIGNATURE = 0x04034b50;
  const offset = entry.localHeaderOffset;
  if (offset + 30 > buffer.length || buffer.readUInt32LE(offset) !== LOCAL_SIGNATURE) {
    throw new Error('This DOCX file appears to be damaged. Please re-save it and upload again.');
  }
  const nameLength = buffer.readUInt16LE(offset + 26);
  const extraLength = buffer.readUInt16LE(offset + 28);
  const dataStart = offset + 30 + nameLength + extraLength;
  const dataEnd = dataStart + entry.compressedSize;
  if (dataEnd > buffer.length) {
    throw new Error('This DOCX file appears to be damaged. Please re-save it and upload again.');
  }
  const compressed = buffer.subarray(dataStart, dataEnd);

  if (entry.uncompressedSize > MAX_DOCUMENT_XML_BYTES) {
    throw new Error('This DOCX file is too large to process. Please upload a smaller CV file.');
  }
  if (entry.compressionMethod === 0) {
    return Buffer.from(compressed); // stored, no compression
  }
  if (entry.compressionMethod === 8) {
    try {
      return inflateRawSync(compressed, { maxOutputLength: MAX_DOCUMENT_XML_BYTES });
    } catch {
      throw new Error('This DOCX file appears to be damaged. Please re-save it and upload again.');
    }
  }
  throw new Error('This DOCX file uses a compression format we cannot read. Please re-save it and upload again.');
}

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

/** word/document.xml -> plain text, keeping paragraph and line breaks. */
function documentXmlToText(xml: string): string {
  const withBreaks = xml
    .replace(/<w:tab\b[^>]*\/>/g, '\t')
    .replace(/<w:br\b[^>]*\/>/g, '\n')
    .replace(/<\/w:p>/g, '\n')
    .replace(/<\/w:tr>/g, '\n');
  const stripped = withBreaks.replace(/<[^>]+>/g, '');
  return decodeXmlEntities(stripped);
}

function extractDocxText(buffer: Buffer): string {
  const entries = readCentralDirectory(buffer);
  const documentEntry = entries.find((entry) => entry.name === 'word/document.xml');
  if (!documentEntry) {
    throw new Error(
      'We could not find the document content in this file. Please upload your CV as a PDF or DOCX file.',
    );
  }
  const xml = readZipEntry(buffer, documentEntry).toString('utf8');
  return documentXmlToText(xml);
}

function normalizeText(text: string): string {
  return text
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .split('\n')
    .map((line) => line.trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Extract plain text from an uploaded CV (PDF or DOCX).
 * Throws an Error with a user-safe message when the file is unsupported,
 * damaged, protected, or contains too little readable text to analyse
 * (for example a scanned image with no text layer).
 */
export async function extractCvText(
  buffer: Buffer,
  fileName: string,
  mime: string,
): Promise<{ text: string; kind: CvKind }> {
  if (!buffer || buffer.length === 0) {
    throw new Error('The uploaded file is empty. Please upload your CV as a PDF or DOCX file.');
  }
  const kind = detectKind(buffer, fileName, mime);
  const rawText = kind === 'pdf' ? await extractPdfText(buffer) : extractDocxText(buffer);
  const text = normalizeText(rawText);

  if (text.length < MIN_TEXT_CHARS) {
    throw new Error(
      'We could not read enough text from this file. If it is a scanned image, please upload a text-based PDF or DOCX version of your CV.',
    );
  }
  return { text, kind };
}
