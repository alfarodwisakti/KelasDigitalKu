import { isTauri } from "@tauri-apps/api/core";
import { BaseDirectory } from "@tauri-apps/api/path";
import { mkdir, readFile, remove, writeFile } from "@tauri-apps/plugin-fs";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { getDatabase } from "./db";

export interface NotesDocument {
  id: string;
  title: string;
  file_name: string;
  relative_path: string;
  format: string;
  template: string;
  is_favorite: number;
  is_pinned: number;
  is_export: number;
  created_at: string;
  updated_at: string;
}

export interface DocumentTemplate {
  id: string;
  label: string;
  description: string;
  paragraphs: Array<{ text: string; style?: "Title" | "Subtitle" | "Heading1" }>;
}

export const documentTemplates: DocumentTemplate[] = [
  { id: "blank", label: "Dokumen kosong", description: "Mulai menulis dari halaman kosong.", paragraphs: [] },
  { id: "makalah", label: "Makalah", description: "Kerangka makalah sekolah dengan bagian-bagian utama.", paragraphs: [
    { text: "Judul Makalah", style: "Title" }, { text: "Nama · Kelas · Mata Pelajaran", style: "Subtitle" },
    { text: "Pendahuluan", style: "Heading1" }, { text: "Latar belakang, rumusan masalah, dan tujuan penulisan." },
    { text: "Pembahasan", style: "Heading1" }, { text: "Uraikan pokok bahasan dengan sumber yang jelas." },
    { text: "Penutup", style: "Heading1" }, { text: "Kesimpulan dan saran." },
    { text: "Daftar Pustaka", style: "Heading1" }, { text: "Tuliskan sumber bacaan yang digunakan." },
  ] },
  { id: "laporan", label: "Laporan", description: "Format dasar laporan kegiatan atau pengamatan.", paragraphs: [
    { text: "Laporan Kegiatan", style: "Title" }, { text: "Nama · Kelas · Tanggal", style: "Subtitle" },
    { text: "Tujuan", style: "Heading1" }, { text: "Tuliskan tujuan kegiatan atau pengamatan." },
    { text: "Alat dan Bahan", style: "Heading1" }, { text: "Tuliskan alat dan bahan yang digunakan." },
    { text: "Langkah Kegiatan", style: "Heading1" }, { text: "Uraikan langkah kegiatan secara berurutan." },
    { text: "Hasil dan Pembahasan", style: "Heading1" }, { text: "Catat hasil dan jelaskan pengamatanmu." },
    { text: "Kesimpulan", style: "Heading1" }, { text: "Simpulkan hasil kegiatan." },
  ] },
  { id: "proposal", label: "Proposal", description: "Kerangka proposal kegiatan siswa.", paragraphs: [
    { text: "Proposal Kegiatan", style: "Title" }, { text: "Nama Kegiatan · Penyelenggara", style: "Subtitle" },
    { text: "Latar Belakang", style: "Heading1" }, { text: "Jelaskan alasan kegiatan ini diadakan." },
    { text: "Tujuan", style: "Heading1" }, { text: "Tuliskan tujuan kegiatan." },
    { text: "Waktu dan Tempat", style: "Heading1" }, { text: "Hari, tanggal, waktu, dan lokasi." },
    { text: "Rencana Kegiatan", style: "Heading1" }, { text: "Uraikan susunan kegiatan." },
    { text: "Anggaran", style: "Heading1" }, { text: "Tuliskan perkiraan kebutuhan biaya." },
    { text: "Penutup", style: "Heading1" }, { text: "Tuliskan harapan dan penutup proposal." },
  ] },
  { id: "surat-resmi", label: "Surat resmi", description: "Kerangka surat resmi untuk keperluan sekolah.", paragraphs: [
    { text: "NAMA SEKOLAH", style: "Title" }, { text: "Alamat dan informasi sekolah", style: "Subtitle" },
    { text: "Nomor: … · Lampiran: … · Perihal: …" }, { text: "Kepada Yth. …" },
    { text: "Dengan hormat," }, { text: "Tuliskan maksud dan isi surat secara jelas." },
    { text: "Hormat kami," }, { text: "Nama dan jabatan" },
  ] },
  { id: "surat-pribadi", label: "Surat pribadi", description: "Kerangka surat pribadi yang sederhana.", paragraphs: [
    { text: "Kota, tanggal" }, { text: "Salam pembuka," }, { text: "Tuliskan kabar dan tujuan suratmu." },
    { text: "Sampaikan pesan atau cerita yang ingin kamu bagikan." }, { text: "Salam hangat," }, { text: "Namamu" },
  ] },
  { id: "tugas-sekolah", label: "Tugas sekolah", description: "Halaman tugas dengan identitas dan isi.", paragraphs: [
    { text: "Judul Tugas", style: "Title" }, { text: "Nama · Kelas · Mata Pelajaran · Tanggal", style: "Subtitle" },
    { text: "Jawaban", style: "Heading1" }, { text: "Mulai tulis jawaban tugasmu di sini." },
  ] },
  { id: "karya-tulis", label: "Karya tulis ilmiah", description: "Kerangka karya tulis ilmiah sederhana.", paragraphs: [
    { text: "Judul Karya Tulis", style: "Title" }, { text: "Nama Penulis · Sekolah · Tahun", style: "Subtitle" },
    { text: "Abstrak", style: "Heading1" }, { text: "Ringkasan tujuan, metode, dan hasil." },
    { text: "Pendahuluan", style: "Heading1" }, { text: "Latar belakang dan rumusan masalah." },
    { text: "Tinjauan Pustaka", style: "Heading1" }, { text: "Landasan teori dan penelitian terkait." },
    { text: "Metode", style: "Heading1" }, { text: "Jelaskan metode yang digunakan." },
    { text: "Hasil dan Pembahasan", style: "Heading1" }, { text: "Paparkan hasil dan pembahasannya." },
    { text: "Kesimpulan", style: "Heading1" }, { text: "Simpulan dan saran." },
    { text: "Daftar Pustaka", style: "Heading1" }, { text: "Cantumkan semua sumber rujukan." },
  ] },
  { id: "daftar-isi", label: "Daftar isi", description: "Halaman pembuka untuk daftar isi otomatis.", paragraphs: [
    { text: "Daftar Isi", style: "Title" }, { text: "Gunakan tab References di WordCraft untuk menyisipkan daftar isi otomatis." },
  ] },
  { id: "catatan-pelajaran", label: "Catatan pelajaran", description: "Catatan terstruktur untuk materi pelajaran.", paragraphs: [
    { text: "Catatan Pelajaran", style: "Title" }, { text: "Mata Pelajaran · Topik · Tanggal", style: "Subtitle" },
    { text: "Ringkasan Materi", style: "Heading1" }, { text: "Tuliskan pokok materi hari ini." },
    { text: "Istilah Penting", style: "Heading1" }, { text: "Catat istilah dan artinya." },
    { text: "Pertanyaan", style: "Heading1" }, { text: "Tuliskan hal yang ingin kamu tanyakan." },
  ] },
];

const supportedExtensions = new Set(["docx", "docm", "dotx", "dotm", "doc", "dot", "odt", "ott", "fodt", "rtf", "txt", "md", "html", "htm", "mht", "mhtml", "tex", "json", "xml"]);
export const notesStorageDescription = isTauri()
  ? "Disimpan secara lokal di perangkat ini"
  : "Disimpan lokal di browser ini (IndexedDB)";

function escapeXml(text: string): string {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&apos;");
}

function stem(fileName: string): string {
  return fileName.replace(/\.[^.]+$/, "").trim() || "Dokumen";
}

function extension(fileName: string): string {
  return fileName.split(".").pop()?.toLowerCase() ?? "";
}

function titleForFile(fileName: string, format: string): string {
  const title = stem(fileName);
  return format === "docx" ? title.replace(/(\.docx)+$/i, "").trim() || "Dokumen" : title;
}

function safeFileName(fileName: string, defaultExtension = "docx"): string {
  const cleaned = fileName
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "-")
    .replace(/[. ]+$/g, "")
    .trim()
    .slice(0, 240);
  const base = cleaned || "Dokumen";
  const extensionStart = base.lastIndexOf(".");
  if (extensionStart > 0) {
    const suffix = base.slice(extensionStart);
    return `${base.slice(0, Math.max(1, 240 - suffix.length))}${suffix}`;
  }
  return `${base.slice(0, 235)}.${defaultExtension}`;
}

function makeDocumentXml(paragraphs: string): string {
  const body = paragraphs || "<w:p/>";
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr></w:body>
</w:document>`;
}

function createDocx(documentXml: string): Uint8Array {
  const files: Record<string, Uint8Array> = {
    "[Content_Types].xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>`),
    "_rels/.rels": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`),
    "word/document.xml": strToU8(documentXml),
      "word/_rels/document.xml.rels": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
    <Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`),
      "word/styles.xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Aptos" w:hAnsi="Aptos"/><w:sz w:val="22"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="160" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>
  <w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:rPr><w:b/><w:sz w:val="36"/></w:rPr><w:pPr><w:spacing w:after="240"/></w:pPr></w:style>
  <w:style w:type="paragraph" w:styleId="Subtitle"><w:name w:val="Subtitle"/><w:basedOn w:val="Normal"/><w:rPr><w:color w:val="666666"/><w:sz w:val="20"/></w:rPr></w:style>
  <w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:rPr><w:b/><w:sz w:val="28"/><w:color w:val="2F5597"/></w:rPr><w:pPr><w:keepNext/><w:spacing w:before="300" w:after="120"/></w:pPr></w:style>
  <w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:rPr><w:b/><w:sz w:val="24"/><w:color w:val="236078"/></w:rPr><w:pPr><w:keepNext/><w:spacing w:before="240" w:after="100"/></w:pPr></w:style>
</w:styles>`),
  };
  return zipSync(files, { level: 6 });
}

export function createTemplateDocx(templateId: string): Uint8Array {
  const template = documentTemplates.find((item) => item.id === templateId) ?? documentTemplates[0]!;
  const paragraphs = template.paragraphs.map(({ text, style }) => {
    const paragraphStyle = style ? `<w:pPr><w:pStyle w:val="${style}"/></w:pPr>` : "";
    return `<w:p>${paragraphStyle}<w:r><w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r></w:p>`;
  }).join("");
  return createDocx(makeDocumentXml(paragraphs));
}

export function createPlainTextDocx(text: string): Uint8Array {
  const html = text.split(/\r?\n/).map((line) => `<p>${escapeHtml(line)}</p>`).join("");
  return createRichDocx(html);
}

function escapeHtml(text: string): string {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function htmlInlineToWordRuns(node: Node, inherited?: { bold?: boolean; italic?: boolean; underline?: boolean; strike?: boolean; color?: string; highlight?: string; size?: number }): string {
  if (node.nodeType === Node.TEXT_NODE) {
    const text = node.textContent ?? "";
    if (!text) return "";
    const props = [
      inherited?.bold ? "<w:b/>" : "",
      inherited?.italic ? "<w:i/>" : "",
      inherited?.underline ? '<w:u w:val="single"/>' : "",
      inherited?.strike ? "<w:strike/>" : "",
      inherited?.color ? `<w:color w:val="${inherited.color}"/>` : "",
      inherited?.highlight ? `<w:shd w:val="clear" w:color="auto" w:fill="${inherited.highlight}"/>` : "",
      inherited?.size ? `<w:sz w:val="${inherited.size}"/><w:szCs w:val="${inherited.size}"/>` : "",
    ].join("");
    const runProps = props ? `<w:rPr>${props}</w:rPr>` : "";
    return `<w:r>${runProps}<w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r>`;
  }
  if (!(node instanceof Element)) return "";
  const style = (node as HTMLElement).style;
  const cssColor = style.color || node.getAttribute("color") || "";
  const rgbColor = cssColor.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/i);
  const normalizedColor = rgbColor ? `#${rgbColor.slice(1).map((part) => Number(part).toString(16).padStart(2, "0")).join("")}` : cssColor;
  const color = /^#[\da-f]{6}$/i.test(normalizedColor) ? normalizedColor.slice(1) : inherited?.color;
  const background = style.backgroundColor;
  const rgbBackground = background.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/i);
  const normalizedBackground = rgbBackground ? `#${rgbBackground.slice(1).map((part) => Number(part).toString(16).padStart(2, "0")).join("")}` : background;
  const highlight = /^#[\da-f]{6}$/i.test(normalizedBackground) ? normalizedBackground.slice(1) : inherited?.highlight;
  const pixels = Number.parseFloat(style.fontSize);
  const size = Number.isFinite(pixels) ? Math.max(12, Math.round(pixels * 1.5)) : inherited?.size;
  const options = {
    bold: inherited?.bold || ["B", "STRONG"].includes(node.tagName),
    italic: inherited?.italic || ["I", "EM"].includes(node.tagName),
    underline: inherited?.underline || node.tagName === "U",
    strike: inherited?.strike || ["S", "STRIKE", "DEL"].includes(node.tagName),
    color,
    highlight,
    size,
  };
  if (node.tagName === "BR") return "<w:r><w:br/></w:r>";
  return Array.from(node.childNodes).map((child) => htmlInlineToWordRuns(child, options)).join("");
}

function htmlBlockToWordParagraph(element: Element, listPrefix = ""): string {
  const tag = element.tagName.toLowerCase();
  const paragraph = tag === "h1" ? '<w:pStyle w:val="Heading1"/>' : tag === "h2" ? '<w:pStyle w:val="Heading2"/>' : "";
  const alignment = ["left", "center", "right", "justify"].includes((element as HTMLElement).style.textAlign)
    ? `<w:jc w:val="${(element as HTMLElement).style.textAlign === "left" ? "start" : (element as HTMLElement).style.textAlign === "right" ? "end" : (element as HTMLElement).style.textAlign}/>`
    : "";
  const runs = `${listPrefix ? `<w:r><w:t xml:space="preserve">${escapeXml(listPrefix)}</w:t></w:r>` : ""}${Array.from(element.childNodes).map((node) => htmlInlineToWordRuns(node)).join("")}`;
  return `<w:p>${paragraph || alignment ? `<w:pPr>${paragraph}${alignment}</w:pPr>` : ""}${runs || "<w:r><w:t/></w:r>"}</w:p>`;
}

function htmlToWordParagraphs(html: string): string {
  const parsed = new DOMParser().parseFromString(html, "text/html");
  const blocks: string[] = [];
  const visit = (node: Element) => {
    const tag = node.tagName.toLowerCase();
    if (tag === "ul" || tag === "ol") {
      Array.from(node.children).filter((child) => child.tagName.toLowerCase() === "li").forEach((item, index) => {
        blocks.push(htmlBlockToWordParagraph(item, tag === "ul" ? "•  " : `${index + 1}.  `));
      });
      return;
    }
    if (["p", "div", "h1", "h2", "blockquote", "pre", "li"].includes(tag)) {
      blocks.push(htmlBlockToWordParagraph(node));
      return;
    }
    if (tag === "br") {
      blocks.push("<w:p/>");
      return;
    }
    if (node.children.length) Array.from(node.children).forEach(visit);
    else if (node.textContent?.trim()) blocks.push(htmlBlockToWordParagraph(node));
  };
  Array.from(parsed.body.childNodes).forEach((node) => {
    if (node instanceof Element) visit(node);
    else if (node.textContent?.trim()) blocks.push(htmlBlockToWordParagraph(node.parentElement ?? parsed.body));
  });
  return blocks.join("");
}

export function createRichDocx(html: string): Uint8Array {
  return createDocx(makeDocumentXml(htmlToWordParagraphs(html)));
}

function extractXmlParagraphs(xml: string, namespace: string, paragraphTag: string, textTag: string): string {
  const parsed = new DOMParser().parseFromString(xml, "application/xml");
  if (parsed.querySelector("parsererror")) throw new Error("Isi dokumen tidak dapat dibaca.");
  const paragraphs = Array.from(parsed.getElementsByTagNameNS(namespace, paragraphTag));
  return paragraphs.map((paragraph) => {
    const parts = Array.from(paragraph.getElementsByTagNameNS(namespace, textTag));
    return parts.map((part) => part.textContent ?? "").join("");
  }).join("\n");
}

function extractRtfText(text: string): string {
  return text
    .replace(/\\'[0-9a-f]{2}/gi, (match) => String.fromCharCode(parseInt(match.slice(2), 16)))
    .replace(/\\par[d]?/g, "\n")
    .replace(/\\line/g, "\n")
    .replace(/\\tab/g, "\t")
    .replace(/\\u(-?\d+)\??/g, (_, value: string) => String.fromCharCode(Number(value) & 0xffff))
    .replace(/\\[a-z]+-?\d* ?/gi, "")
    .replace(/[{}]/g, "")
    .replace(/\\([{}\\])/g, "$1")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function extractPlainText(fileName: string, bytes: Uint8Array): string {
  const format = extension(fileName);
  const content = strFromU8(bytes);
  if (["docx", "docm", "dotx", "dotm"].includes(format)) {
    const archive = unzipSync(bytes);
    const document = archive["word/document.xml"];
    if (!document) throw new Error("Isi dokumen Word tidak ditemukan.");
    return extractXmlParagraphs(strFromU8(document), "http://schemas.openxmlformats.org/wordprocessingml/2006/main", "p", "t");
  }
  if (["odt", "ott", "fodt"].includes(format)) {
    const archive = format === "fodt" ? undefined : unzipSync(bytes);
    const xml = format === "fodt" ? content : archive?.["content.xml"] ? strFromU8(archive["content.xml"]) : "";
    if (!xml) throw new Error("Isi dokumen OpenDocument tidak ditemukan.");
    const parsed = new DOMParser().parseFromString(xml, "application/xml");
    if (parsed.querySelector("parsererror")) throw new Error("Isi dokumen OpenDocument tidak dapat dibaca.");
    return Array.from(parsed.getElementsByTagNameNS("urn:oasis:names:tc:opendocument:xmlns:text:1.0", "p"))
      .map((paragraph) => paragraph.textContent ?? "")
      .join("\n");
  }
  if (["html", "htm", "mht", "mhtml", "xml"].includes(format)) {
    const parsed = new DOMParser().parseFromString(content, format === "xml" ? "application/xml" : "text/html");
    if (parsed.querySelector("parsererror")) throw new Error("Isi berkas tidak dapat dibaca.");
    const body = parsed.body;
    if (!body) return parsed.documentElement.textContent?.trim() ?? "";
    body.querySelectorAll("script,style,head").forEach((element) => element.remove());
    return body.innerText || body.textContent || "";
  }
  if (format === "rtf") return extractRtfText(content);
  if (["doc", "dot"].includes(format)) {
    throw new Error("Format Word lama (.doc) tidak bisa diedit tanpa WordCraft. Berkas aslinya tetap aman dan dapat diunduh.");
  }
  return content.replace(/^\uFEFF/, "");
}

function wordRunToHtml(run: Element): string {
  const text = Array.from(run.getElementsByTagNameNS("http://schemas.openxmlformats.org/wordprocessingml/2006/main", "t"))
    .map((part) => escapeHtml(part.textContent ?? ""))
    .join("");
  if (!text) return Array.from(run.getElementsByTagNameNS("http://schemas.openxmlformats.org/wordprocessingml/2006/main", "br")).length ? "<br>" : "";
  const namespace = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
  const props = run.getElementsByTagNameNS(namespace, "rPr")[0];
  if (!props) return text;
  const bold = props.getElementsByTagNameNS(namespace, "b").length > 0;
  const italic = props.getElementsByTagNameNS(namespace, "i").length > 0;
  const underline = props.getElementsByTagNameNS(namespace, "u").length > 0;
  const strike = props.getElementsByTagNameNS(namespace, "strike").length > 0;
  const color = props.getElementsByTagNameNS(namespace, "color")[0]?.getAttributeNS(namespace, "val");
  const highlight = props.getElementsByTagNameNS(namespace, "shd")[0]?.getAttributeNS(namespace, "fill");
  const size = props.getElementsByTagNameNS(namespace, "sz")[0]?.getAttributeNS(namespace, "val");
  const styles = [
    color && /^[\da-f]{6}$/i.test(color) ? `color:#${color}` : "",
    highlight && /^[\da-f]{6}$/i.test(highlight) ? `background-color:#${highlight}` : "",
    size && /^\d+$/.test(size) ? `font-size:${Number(size) / 1.5}px` : "",
  ].filter(Boolean);
  let html = text;
  if (bold) html = `<strong>${html}</strong>`;
  if (italic) html = `<em>${html}</em>`;
  if (underline) html = `<u>${html}</u>`;
  if (strike) html = `<s>${html}</s>`;
  return styles.length ? `<span style="${styles.join(";")}">${html}</span>` : html;
}

export function extractEditableHtml(fileName: string, bytes: Uint8Array): string {
  if (["docx", "docm", "dotx", "dotm"].includes(extension(fileName))) {
    const archive = unzipSync(bytes);
    const data = archive["word/document.xml"];
    if (!data) throw new Error("Isi dokumen Word tidak ditemukan.");
    const namespace = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
    const parsed = new DOMParser().parseFromString(strFromU8(data), "application/xml");
    if (parsed.querySelector("parsererror")) throw new Error("Isi dokumen Word tidak dapat dibaca.");
    return Array.from(parsed.getElementsByTagNameNS(namespace, "p")).map((paragraph) => {
      const style = paragraph.getElementsByTagNameNS(namespace, "pStyle")[0]?.getAttributeNS(namespace, "val");
      const tag = style === "Title" || style === "Heading1" ? "h1" : style === "Subtitle" || style === "Heading2" ? "h2" : "p";
      const runs = Array.from(paragraph.childNodes)
        .filter((child): child is Element => child instanceof Element && child.localName === "r")
        .map(wordRunToHtml)
        .join("");
      return `<${tag}>${runs || "<br>"}</${tag}>`;
    }).join("");
  }
  const text = extractPlainText(fileName, bytes);
  return text.split(/\r?\n/).map((line) => `<p>${escapeHtml(line) || "<br>"}</p>`).join("");
}

async function ensureDocumentDirectory(): Promise<void> {
  if (isTauri()) await mkdir("catatanku", { baseDir: BaseDirectory.AppData, recursive: true });
}

interface BrowserDocumentRecord extends NotesDocument {
  bytes: Uint8Array;
}

let browserDatabasePromise: Promise<IDBDatabase> | undefined;

function getBrowserDatabase(): Promise<IDBDatabase> {
  if (!("indexedDB" in window)) throw new Error("Penyimpanan lokal browser tidak tersedia.");
  browserDatabasePromise ??= new Promise((resolve, reject) => {
    const request = window.indexedDB.open("kelasdigitalku-catatanku", 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("documents", { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      browserDatabasePromise = undefined;
      reject(request.error ?? new Error("Penyimpanan lokal CatatanKu tidak dapat dibuka."));
    };
  });
  return browserDatabasePromise;
}

async function browserRequest<T>(
  mode: IDBTransactionMode,
  createRequest: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const database = await getBrowserDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction("documents", mode);
    let result: T;
    const request = createRequest(transaction.objectStore("documents"));
    request.onsuccess = () => {
      result = request.result;
    };
    request.onerror = () => reject(request.error ?? new Error("Operasi penyimpanan dokumen gagal."));
    transaction.oncomplete = () => resolve(result);
    transaction.onerror = () => reject(transaction.error ?? new Error("Transaksi penyimpanan dokumen gagal."));
    transaction.onabort = () => reject(transaction.error ?? new Error("Transaksi penyimpanan dokumen dibatalkan."));
  });
}

function browserDocumentRecord(document: NotesDocument, bytes: Uint8Array): BrowserDocumentRecord {
  return { ...document, bytes: bytes.slice() };
}

function browserDocumentMetadata(record: BrowserDocumentRecord): NotesDocument {
  const { bytes: _bytes, ...document } = record;
  return document;
}

function localTimestamp(): string {
  return new Date().toISOString();
}

function newBrowserDocument(
  fileName: string,
  relativePath: string,
  format: string,
  template: string,
  isExport: boolean,
): NotesDocument {
  const now = localTimestamp();
  return {
    id: crypto.randomUUID(),
    title: titleForFile(fileName, format),
    file_name: fileName,
    relative_path: relativePath,
    format,
    template,
    is_favorite: 0,
    is_pinned: 0,
    is_export: isExport ? 1 : 0,
    created_at: now,
    updated_at: now,
  };
}

export async function listNotesDocuments(search: string, filter: string): Promise<NotesDocument[]> {
  if (!isTauri()) {
    const records = await browserRequest<BrowserDocumentRecord[]>("readonly", (store) => store.getAll());
    const query = search.trim().toLocaleLowerCase("id-ID");
    return records
      .filter((document) => {
        if (query && !`${document.title} ${document.file_name}`.toLocaleLowerCase("id-ID").includes(query)) return false;
        if (filter === "pinned" && !document.is_pinned) return false;
        if (filter === "favorites" && !document.is_favorite) return false;
        if (filter === "exports" ? !document.is_export : Boolean(document.is_export)) return false;
        return true;
      })
      .sort((a, b) => b.is_pinned - a.is_pinned || b.is_favorite - a.is_favorite || b.updated_at.localeCompare(a.updated_at))
      .map(browserDocumentMetadata);
  }
  const db = await getDatabase();
  const conditions: string[] = [];
  const params: unknown[] = [];
  if (search.trim()) {
    params.push(`%${search.trim()}%`);
    conditions.push(`(title LIKE $${params.length} OR file_name LIKE $${params.length})`);
  }
  if (filter === "pinned") conditions.push("is_pinned = 1");
  if (filter === "favorites") conditions.push("is_favorite = 1");
  if (filter === "exports") conditions.push("is_export = 1");
  if (filter !== "exports") conditions.push("is_export = 0");
  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  return db.select<NotesDocument[]>(
    `SELECT * FROM notes_documents ${where} ORDER BY is_pinned DESC, is_favorite DESC, updated_at DESC`,
    params,
  );
}

async function insertDocument(
  fileName: string,
  relativePath: string,
  format: string,
  template: string,
  isExport: boolean,
  bytes: Uint8Array,
): Promise<NotesDocument> {
  if (!isTauri()) {
    const document = newBrowserDocument(fileName, relativePath, format, template, isExport);
    await browserRequest("readwrite", (store) => store.add(browserDocumentRecord(document, bytes)));
    return document;
  }
  const id = crypto.randomUUID();
  const title = titleForFile(fileName, format);
  const db = await getDatabase();
  await db.execute(
    "INSERT INTO notes_documents (id, title, file_name, relative_path, format, template, is_export) VALUES ($1, $2, $3, $4, $5, $6, $7)",
    [id, title, fileName, relativePath, format, template, isExport ? 1 : 0],
  );
  try {
    const rows = await db.select<NotesDocument[]>("SELECT * FROM notes_documents WHERE id = $1", [id]);
    const document = rows[0];
    if (!document) throw new Error("Dokumen tersimpan, tetapi informasinya tidak dapat dibaca kembali.");
    return document;
  } catch (error) {
    await db.execute("DELETE FROM notes_documents WHERE id = $1", [id]).catch((rollbackError: unknown) => {
      console.error("Could not roll back CatatanKu document metadata.", rollbackError);
    });
    throw error;
  }
}

export async function createNotesDocument(title: string, templateId: string): Promise<{ document: NotesDocument; bytes: Uint8Array }> {
  const safeTitle = (title || "Dokumen baru").replace(/[<>:"/\\|?*\u0000-\u001f]/g, "-").replace(/[. ]+$/g, "").trim().slice(0, 100).replace(/(\.docx)+$/i, "").trim() || "Dokumen baru";
  const safeName = `${safeTitle}.docx`;
  const bytes = createTemplateDocx(templateId);
  const id = crypto.randomUUID();
  const relativePath = `catatanku/${id}.docx`;
  await ensureDocumentDirectory();
  if (isTauri()) await writeFile(relativePath, bytes, { baseDir: BaseDirectory.AppData, createNew: true });
  try {
    const document = await insertDocument(safeName, relativePath, "docx", templateId, false, bytes);
    return { document, bytes };
  } catch (error) {
    if (isTauri()) await remove(relativePath, { baseDir: BaseDirectory.AppData }).catch((removeError: unknown) => {
      console.error("Could not remove an orphaned CatatanKu template file.", removeError);
    });
    throw error;
  }
}

export async function importNotesDocument(fileName: string, bytes: Uint8Array): Promise<{ document: NotesDocument; bytes: Uint8Array }> {
  const safeName = safeFileName(fileName);
  const format = extension(safeName);
  if (!supportedExtensions.has(format)) throw new Error(`Format .${format || "tanpa ekstensi"} belum didukung WordCraft.`);
  const id = crypto.randomUUID();
  const relativePath = `catatanku/${id}.${format}`;
  await ensureDocumentDirectory();
  if (isTauri()) await writeFile(relativePath, bytes, { baseDir: BaseDirectory.AppData, createNew: true });
  try {
    const document = await insertDocument(safeName, relativePath, format, "import", false, bytes);
    return { document, bytes };
  } catch (error) {
    if (isTauri()) await remove(relativePath, { baseDir: BaseDirectory.AppData }).catch((removeError: unknown) => {
      console.error("Could not remove an orphaned imported CatatanKu file.", removeError);
    });
    throw error;
  }
}

export async function readNotesDocument(document: NotesDocument): Promise<Uint8Array> {
  if (!document.relative_path.startsWith("catatanku/")) throw new Error("Lokasi dokumen tidak valid.");
  if (!isTauri()) {
    const record = await browserRequest<BrowserDocumentRecord | undefined>("readonly", (store) => store.get(document.id));
    if (!record) throw new Error("Dokumen tidak ditemukan di penyimpanan browser.");
    return record.bytes.slice();
  }
  return readFile(document.relative_path, { baseDir: BaseDirectory.AppData });
}

export async function saveNotesDocument(
  activeDocument: NotesDocument | null,
  name: string,
  bytes: Uint8Array,
  saveAs: boolean,
): Promise<{ document: NotesDocument; isExport: boolean }> {
  const safeName = safeFileName(name);
  const format = extension(safeName);
  if (!supportedExtensions.has(format) && format !== "pdf" && format !== "png") {
    throw new Error(`Format .${format || "tanpa ekstensi"} tidak dapat disimpan di CatatanKu.`);
  }

  const isExport = !saveAs && Boolean(activeDocument) && format !== activeDocument!.format;
  if (isExport || (!activeDocument && !saveAs)) {
    const exportId = crypto.randomUUID();
    const relativePath = `catatanku/${exportId}.${format}`;
    await ensureDocumentDirectory();
    if (isTauri()) await writeFile(relativePath, bytes, { baseDir: BaseDirectory.AppData, createNew: true });
    try {
      return { document: await insertDocument(safeName, relativePath, format, "export", true, bytes), isExport: true };
    } catch (error) {
      if (isTauri()) await remove(relativePath, { baseDir: BaseDirectory.AppData }).catch((removeError: unknown) => {
        console.error("Could not remove an orphaned CatatanKu export.", removeError);
      });
      throw error;
    }
  }

  if (activeDocument) {
    if (!isTauri()) {
      const document = await browserMutateDocument(activeDocument.id, (current) => ({
        ...current,
        title: saveAs ? titleForFile(safeName, format) : titleForFile(current.file_name, format),
        file_name: saveAs ? safeName : current.file_name,
        relative_path: `catatanku/${activeDocument.id}-${crypto.randomUUID()}.${format}`,
        format,
        is_export: saveAs ? 0 : current.is_export,
        updated_at: localTimestamp(),
      }), bytes);
      return { document, isExport: false };
    }
    const db = await getDatabase();
    const relativePath = `catatanku/${activeDocument.id}-${crypto.randomUUID()}.${format}`;
    const storedFileName = saveAs ? safeName : activeDocument.file_name;
    const storedTitle = saveAs ? titleForFile(safeName, format) : titleForFile(activeDocument.file_name, format);
    await writeFile(relativePath, bytes, { baseDir: BaseDirectory.AppData, createNew: true });
    let metadataUpdated = false;
    try {
      await db.execute(
        "UPDATE notes_documents SET title = $1, file_name = $2, relative_path = $3, format = $4, is_export = CASE WHEN $6 = 1 THEN 0 ELSE is_export END, updated_at = CURRENT_TIMESTAMP WHERE id = $5",
        [storedTitle, storedFileName, relativePath, format, activeDocument.id, saveAs ? 1 : 0],
      );
      metadataUpdated = true;
      await remove(activeDocument.relative_path, { baseDir: BaseDirectory.AppData }).catch((error: unknown) => {
        console.error("Could not clean up the previous CatatanKu document revision.", error);
      });
      const rows = await db.select<NotesDocument[]>("SELECT * FROM notes_documents WHERE id = $1", [activeDocument.id]);
      const document = rows[0];
      if (!document) throw new Error("Dokumen tersimpan, tetapi informasinya tidak dapat dibaca kembali.");
      return { document, isExport: false };
    } catch (error) {
      if (!metadataUpdated) {
        await remove(relativePath, { baseDir: BaseDirectory.AppData }).catch((removeError: unknown) => {
          console.error("Could not remove an unsaved CatatanKu revision.", removeError);
        });
      }
      throw error;
    }
  }

  const relativePath = `catatanku/${crypto.randomUUID()}.${format}`;
  await ensureDocumentDirectory();
  if (isTauri()) await writeFile(relativePath, bytes, { baseDir: BaseDirectory.AppData, createNew: true });
  try {
    return { document: await insertDocument(safeName, relativePath, format, "blank", false, bytes), isExport: false };
  } catch (error) {
    if (isTauri()) await remove(relativePath, { baseDir: BaseDirectory.AppData }).catch((removeError: unknown) => {
      console.error("Could not remove an orphaned CatatanKu document.", removeError);
    });
    throw error;
  }
}

export async function setNotesDocumentFlag(
  id: string,
  flag: "is_favorite" | "is_pinned",
  value: boolean,
): Promise<void> {
  if (!isTauri()) {
    await browserMutateDocument(id, (document) => ({ ...document, [flag]: value ? 1 : 0, updated_at: localTimestamp() }));
    return;
  }
  const db = await getDatabase();
  await db.execute(`UPDATE notes_documents SET ${flag} = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`, [value ? 1 : 0, id]);
}

export async function renameNotesDocument(id: string, title: string): Promise<void> {
  const nextTitle = title.trim().slice(0, 100);
  if (!nextTitle) throw new Error("Nama dokumen tidak boleh kosong.");
  if (!isTauri()) {
    await browserMutateDocument(id, (document) => ({ ...document, title: nextTitle, updated_at: localTimestamp() }));
    return;
  }
  const db = await getDatabase();
  await db.execute("UPDATE notes_documents SET title = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2", [nextTitle, id]);
}

export async function deleteNotesDocument(document: NotesDocument): Promise<void> {
  if (!document.relative_path.startsWith("catatanku/")) throw new Error("Lokasi dokumen tidak valid.");
  if (!isTauri()) {
    await browserRequest("readwrite", (store) => store.delete(document.id));
    return;
  }
  const db = await getDatabase();
  await db.execute("DELETE FROM notes_documents WHERE id = $1", [document.id]);
  try {
    await remove(document.relative_path, { baseDir: BaseDirectory.AppData });
  } catch (error) {
    await db.execute(
      "INSERT INTO notes_documents (id, title, file_name, relative_path, format, template, is_favorite, is_pinned, is_export, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)",
      [
        document.id,
        document.title,
        document.file_name,
        document.relative_path,
        document.format,
        document.template,
        document.is_favorite,
        document.is_pinned,
        document.is_export,
        document.created_at,
        document.updated_at,
      ],
    ).catch((rollbackError: unknown) => {
      console.error("Could not restore CatatanKu document metadata after a failed file deletion.", rollbackError);
    });
    throw error;
  }
}

export async function toggleNotesDocumentPin(id: string, pinned: boolean): Promise<void> {
  return setNotesDocumentFlag(id, "is_pinned", pinned);
}

export async function toggleNotesDocumentFavorite(id: string, favorite: boolean): Promise<void> {
  return setNotesDocumentFlag(id, "is_favorite", favorite);
}

async function browserMutateDocument(
  id: string,
  update: (document: NotesDocument) => NotesDocument,
  bytes?: Uint8Array,
): Promise<NotesDocument> {
  const database = await getBrowserDatabase();
  return new Promise<NotesDocument>((resolve, reject) => {
    const transaction = database.transaction("documents", "readwrite");
    const store = transaction.objectStore("documents");
    let failure: Error | undefined;
    let updatedDocument: NotesDocument;
    const request = store.get(id);
    request.onsuccess = () => {
      const record = request.result as BrowserDocumentRecord | undefined;
      if (!record) {
        failure = new Error("Dokumen tidak ditemukan di penyimpanan browser.");
        transaction.abort();
        return;
      }
      updatedDocument = update(browserDocumentMetadata(record));
      store.put(browserDocumentRecord(updatedDocument, bytes ?? record.bytes));
    };
    request.onerror = () => {
      failure = request.error ?? new Error("Dokumen gagal dibaca dari penyimpanan browser.");
      transaction.abort();
    };
    transaction.oncomplete = () => resolve(updatedDocument);
    transaction.onerror = () => reject(failure ?? transaction.error ?? new Error("Pembaruan dokumen gagal."));
    transaction.onabort = () => reject(failure ?? transaction.error ?? new Error("Pembaruan dokumen dibatalkan."));
  });
}
