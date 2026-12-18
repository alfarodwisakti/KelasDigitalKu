import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDownToLine,
  ArrowLeft,
  Bold,
  Check,
  Clock3,
  Download,
  File,
  FilePlus2,
  FileText,
  Heading1,
  Heading2,
  Highlighter,
  IndentDecrease,
  IndentIncrease,
  Italic,
  FolderOpen,
  List,
  ListOrdered,
  LoaderCircle,
  Minus,
  MoreHorizontal,
  Pencil,
  Pin,
  Plus,
  Redo2,
  Search,
  Star,
  Strikethrough,
  Trash2,
  Underline,
  Undo2,
  Upload,
  X,
} from "lucide-react";
import {
  createNotesDocument,
  createRichDocx,
  deleteNotesDocument,
  documentTemplates,
  extractEditableHtml,
  importNotesDocument,
  listNotesDocuments,
  notesStorageDescription,
  readNotesDocument,
  renameNotesDocument,
  saveNotesDocument,
  toggleNotesDocumentFavorite,
  toggleNotesDocumentPin,
  type NotesDocument,
} from "./catatanku-data";

interface CatatanKuProps {
  onRegisterLeaveGuard: (guard: () => boolean) => void;
}

type LibraryFilter = "all" | "pinned" | "favorites" | "exports";
type SaveStatus = "idle" | "saving" | "saved" | "dirty" | "error";

const filters: Array<{ id: LibraryFilter; label: string }> = [
  { id: "all", label: "Semua dokumen" },
  { id: "pinned", label: "Disematkan" },
  { id: "favorites", label: "Favorit" },
  { id: "exports", label: "Ekspor" },
];

const supportedFiles = ".docx,.docm,.dotx,.dotm,.doc,.dot,.odt,.ott,.fodt,.rtf,.txt,.md,.html,.htm,.mht,.mhtml,.tex,.json,.xml";
const ribbonTabs = ["File", "Home", "Insert", "Draw", "Design", "Layout", "References", "Mailings", "Review", "View", "Help"];

function documentDate(value: string): string {
  const parsed = new Date(value.replace(" ", "T") + (value.includes("Z") ? "" : "Z"));
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" }).format(parsed);
}

function formatLabel(format: string): string {
  return format.toUpperCase();
}

function downloadBytes(fileName: string, bytes: Uint8Array, mimeType: string): void {
  const url = URL.createObjectURL(new Blob([bytes], { type: mimeType }));
  const anchor = window.document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.style.display = "none";
  window.document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function CatatanKu({ onRegisterLeaveGuard }: CatatanKuProps) {
  const [documents, setDocuments] = useState<NotesDocument[]>([]);
  const [filter, setFilter] = useState<LibraryFilter>("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [templateDialog, setTemplateDialog] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState("blank");
  const [newTitle, setNewTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [editorVisible, setEditorVisible] = useState(false);
  const [currentDocument, setCurrentDocument] = useState<NotesDocument | null>(null);
  const [wordcraftReady, setWordcraftReady] = useState(false);
  const [wordcraftFailed, setWordcraftFailed] = useState(false);
  const [wordcraftVersion, setWordcraftVersion] = useState<string | null>(null);
  const [editorSessionKey, setEditorSessionKey] = useState(0);
  const [editorHtml, setEditorHtml] = useState("");
  const [plainTextReady, setPlainTextReady] = useState(false);
  const [plainTextLoadError, setPlainTextLoadError] = useState<string | null>(null);
  const [activeRibbonTab, setActiveRibbonTab] = useState("Home");
  const [navigationTab, setNavigationTab] = useState<"Headings" | "Pages" | "Results">("Headings");
  const [navigationSearch, setNavigationSearch] = useState("");
  const [navigationVisible, setNavigationVisible] = useState(true);
  const [autoSave, setAutoSave] = useState(true);
  const [zoom, setZoom] = useState(100);
  const [dirty, setDirty] = useState(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const importInputRef = useRef<HTMLInputElement>(null);
  const pendingOpenRef = useRef<{ document: NotesDocument; bytes: Uint8Array } | null>(null);
  const currentDocumentRef = useRef<NotesDocument | null>(null);
  const editorVisibleRef = useRef(false);
  const dirtyRef = useRef(false);
  const editorHtmlRef = useRef("");
  const editorRef = useRef<HTMLDivElement>(null);
  const editorRevisionRef = useRef(0);
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    let active = true;
    setLoading(true);
    listNotesDocuments(search, filter)
      .then((result) => {
        if (active) {
          setDocuments(result);
          setError(null);
        }
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Dokumen lokal tidak dapat dimuat.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [search, filter, reloadKey]);

  useEffect(() => {
    editorVisibleRef.current = editorVisible;
  }, [editorVisible]);

  useEffect(() => {
    currentDocumentRef.current = currentDocument;
  }, [currentDocument]);

  useEffect(() => {
    dirtyRef.current = dirty;
  }, [dirty]);

  const leaveGuard = useCallback(() => {
    if (!editorVisibleRef.current || !dirtyRef.current) return true;
    return window.confirm("Perubahan dokumen belum disimpan. Tetap keluar dari CatatanKu?");
  }, []);

  useEffect(() => {
    onRegisterLeaveGuard(leaveGuard);
    return () => onRegisterLeaveGuard(() => true);
  }, [leaveGuard, onRegisterLeaveGuard]);

  const refreshDocuments = () => setReloadKey((key) => key + 1);

  const sendOpenToWordcraft = useCallback((document: NotesDocument, bytes: Uint8Array) => {
    const target = iframeRef.current?.contentWindow;
    if (!target) {
      pendingOpenRef.current = { document, bytes };
      return;
    }
    const transferable = bytes.slice().buffer;
    target.postMessage({ type: "wordcraft:open", name: document.file_name, bytes: transferable }, window.location.origin, [transferable]);
    pendingOpenRef.current = null;
  }, []);

  const beginEditing = (document: NotesDocument, bytes: Uint8Array) => {
    pendingOpenRef.current = { document, bytes };
    currentDocumentRef.current = document;
    setCurrentDocument(document);
    setWordcraftReady(false);
    setWordcraftFailed(true);
    setWordcraftVersion(null);
    setEditorSessionKey((key) => key + 1);
    setEditorHtml("");
    editorHtmlRef.current = "";
    editorRevisionRef.current = 0;
    setPlainTextReady(false);
    setPlainTextLoadError(null);
    setDirty(false);
    setSaveStatus("idle");
    setMessage(null);
    setEditorVisible(true);
    setReloadKey((key) => key + 1);
    try {
      const html = extractEditableHtml(document.file_name, bytes);
      editorHtmlRef.current = html;
      setEditorHtml(html);
      setPlainTextReady(true);
    } catch (cause) {
      setPlainTextLoadError(cause instanceof Error ? cause.message : "Isi dokumen tidak dapat dibuka dalam editor.");
    }
  };

  const enterPlainTextMode = useCallback(async (document: NotesDocument, bytes: Uint8Array, reason: string) => {
    setWordcraftFailed(true);
    setWordcraftReady(false);
    setPlainTextReady(false);
    setPlainTextLoadError(null);
    setMessage(reason);
    try {
      const html = extractEditableHtml(document.file_name, bytes);
      if (currentDocumentRef.current?.id !== document.id) return;
      editorHtmlRef.current = html;
      setEditorHtml(html);
      setPlainTextReady(true);
      setMessage("WordCraft tidak tersedia. Editor teks lokal aktif; dokumen disimpan sebagai DOCX.");
    } catch (cause) {
      if (currentDocumentRef.current?.id !== document.id) return;
      setPlainTextLoadError(cause instanceof Error ? cause.message : "Isi dokumen tidak dapat dibuka dalam editor teks.");
    }
  }, []);

  useEffect(() => {
    if (plainTextReady && editorRef.current) {
      editorRef.current.innerHTML = editorHtmlRef.current;
    }
  }, [plainTextReady]);

  const createDocument = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const { document, bytes } = await createNotesDocument(newTitle || "Dokumen baru", selectedTemplate);
      setTemplateDialog(false);
      beginEditing(document, bytes);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Dokumen baru gagal dibuat.");
    } finally {
      setBusy(false);
    }
  };

  const openDocument = async (document: NotesDocument) => {
    setError(null);
    setBusy(true);
    try {
      const bytes = await readNotesDocument(document);
      beginEditing(document, bytes);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Dokumen gagal dibuka.");
    } finally {
      setBusy(false);
    }
  };

  const importFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const { document, bytes: storedBytes } = await importNotesDocument(file.name, bytes);
      beginEditing(document, storedBytes);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Dokumen gagal diimpor.");
    } finally {
      setBusy(false);
    }
  };

  const closeEditor = () => {
    if (!leaveGuard()) return;
    setEditorVisible(false);
    setCurrentDocument(null);
    currentDocumentRef.current = null;
    setDirty(false);
    setSaveStatus("idle");
    setMessage(null);
    refreshDocuments();
  };

  const savePlainText = useCallback((text: string) => {
    const revision = editorRevisionRef.current;
    setSaveStatus("saving");
    setMessage("Menyimpan dokumen...");
    saveQueueRef.current = saveQueueRef.current
      .catch(() => undefined)
      .then(async () => {
        const activeDocument = currentDocumentRef.current;
        if (!activeDocument) throw new Error("Tidak ada dokumen aktif untuk disimpan.");
        const bytes = createRichDocx(text);
        const title = activeDocument.title.replace(/(\.docx)+$/i, "");
        const saveAs = activeDocument.format !== "docx" || title !== activeDocument.title;
        const name = saveAs ? `${title}.docx` : activeDocument.file_name;
        const result = await saveNotesDocument(activeDocument, name, bytes, saveAs);
        currentDocumentRef.current = result.document;
        setCurrentDocument(result.document);
        refreshDocuments();
        if (editorRevisionRef.current === revision) {
          dirtyRef.current = false;
          setDirty(false);
          setSaveStatus("saved");
          setMessage(`Tersimpan otomatis · ${documentDate(result.document.updated_at)}`);
        } else {
          dirtyRef.current = true;
          setDirty(true);
          setSaveStatus("dirty");
        }
      })
      .catch((cause: unknown) => {
        setSaveStatus("error");
        setMessage(cause instanceof Error ? cause.message : "Dokumen gagal disimpan.");
      });
  }, []);

  useEffect(() => {
    if (!editorVisible || !wordcraftFailed || !plainTextReady || !dirty || !autoSave) return;
    const timer = window.setTimeout(() => savePlainText(editorHtmlRef.current), 900);
    return () => window.clearTimeout(timer);
  }, [autoSave, dirty, editorHtml, editorVisible, plainTextReady, savePlainText, wordcraftFailed]);

  useEffect(() => {
    if (!editorVisible || !wordcraftFailed) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        if (plainTextReady && dirtyRef.current) savePlainText(editorHtmlRef.current);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [editorVisible, plainTextReady, savePlainText, wordcraftFailed]);

  const onWordcraftMessage = useCallback((event: MessageEvent) => {
    const frame = iframeRef.current;
    if (!frame?.contentWindow || event.source !== frame.contentWindow || event.origin !== window.location.origin) return;
    const data: unknown = event.data;
    if (!data || typeof data !== "object" || !("type" in data) || typeof data.type !== "string") return;
    const payload = data as Record<string, unknown>;

    if (payload.type === "wordcraft:ready") {
      setWordcraftReady(true);
      setWordcraftFailed(false);
      setWordcraftVersion(typeof payload.version === "string" && payload.version.trim() ? payload.version.trim() : null);
      setSaveStatus("idle");
      const pending = pendingOpenRef.current;
      if (pending) sendOpenToWordcraft(pending.document, pending.bytes);
      return;
    }
    if (payload.type === "wordcraft:failed") {
      const pending = pendingOpenRef.current;
      if (pending) {
        void enterPlainTextMode(
          pending.document,
          pending.bytes,
          typeof payload.error === "string" ? payload.error : "WordCraft gagal dimulai.",
        );
      }
      return;
    }
    if (payload.type === "wordcraft:dirty" && typeof payload.dirty === "boolean") {
      dirtyRef.current = payload.dirty;
      setDirty(payload.dirty);
      setSaveStatus(payload.dirty ? "dirty" : "saved");
      return;
    }
    if (payload.type !== "wordcraft:save" || typeof payload.name !== "string" || typeof payload.saveAs !== "boolean") return;

    let bytes: Uint8Array<ArrayBuffer>;
    if (payload.bytes instanceof ArrayBuffer) {
      bytes = new Uint8Array(payload.bytes);
    } else if (payload.bytes instanceof Uint8Array) {
      bytes = new Uint8Array(payload.bytes);
    } else {
      setSaveStatus("error");
      setMessage("WordCraft mengirim data dokumen dengan format yang tidak dikenal.");
      return;
    }

    const snapshot = bytes.slice();
    const activeDocument = currentDocumentRef.current;
    setSaveStatus("saving");
    setMessage("Menyimpan dokumen ke perangkat...");
    saveQueueRef.current = saveQueueRef.current
      .catch(() => undefined)
      .then(async () => {
        const result = await saveNotesDocument(activeDocument, payload.name as string, snapshot, payload.saveAs as boolean);
        if (!result.isExport) {
          currentDocumentRef.current = result.document;
          setCurrentDocument(result.document);
          dirtyRef.current = false;
          setDirty(false);
          setSaveStatus("saved");
          setMessage(`Tersimpan di perangkat · ${documentDate(result.document.updated_at)}`);
        } else {
          setSaveStatus("saved");
          setMessage(`Ekspor ${formatLabel(result.document.format)} tersimpan di CatatanKu.`);
        }
        refreshDocuments();
      })
      .catch((cause: unknown) => {
        setSaveStatus("error");
        setMessage(cause instanceof Error ? cause.message : "Dokumen gagal disimpan.");
      });
  }, [enterPlainTextMode, sendOpenToWordcraft]);

  useEffect(() => {
    window.addEventListener("message", onWordcraftMessage);
    return () => window.removeEventListener("message", onWordcraftMessage);
  }, [onWordcraftMessage]);

  useEffect(() => {
    if (!editorVisible) return;
    const timer = window.setTimeout(() => {
      if (!wordcraftReady && !wordcraftFailed) {
        const pending = pendingOpenRef.current;
        if (pending) void enterPlainTextMode(pending.document, pending.bytes, "WordCraft belum tersedia.");
      }
    }, 20000);
    return () => window.clearTimeout(timer);
  }, [editorVisible, enterPlainTextMode, wordcraftReady, wordcraftFailed]);

  const toggleFlag = async (document: NotesDocument, flag: "is_pinned" | "is_favorite") => {
    setError(null);
    try {
      if (flag === "is_pinned") await toggleNotesDocumentPin(document.id, document.is_pinned === 0);
      else await toggleNotesDocumentFavorite(document.id, document.is_favorite === 0);
      refreshDocuments();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Preferensi dokumen gagal disimpan.");
    }
  };

  const renameDocument = async (document: NotesDocument) => {
    const title = window.prompt("Nama dokumen", document.title);
    if (title === null || title.trim() === document.title) return;
    setError(null);
    try {
      await renameNotesDocument(document.id, title);
      refreshDocuments();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Nama dokumen gagal diubah.");
    }
  };

  const removeDocument = async (document: NotesDocument) => {
    if (!window.confirm(`Hapus "${document.title}" dari CatatanKu? Berkas lokalnya akan dihapus permanen.`)) return;
    setError(null);
    try {
      await deleteNotesDocument(document);
      refreshDocuments();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Dokumen gagal dihapus.");
    }
  };

  const downloadDocument = async (document: NotesDocument) => {
    setError(null);
    try {
      const bytes = await readNotesDocument(document);
      downloadBytes(document.file_name, bytes, document.format === "pdf" ? "application/pdf" : "application/octet-stream");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Berkas ekspor gagal diunduh.");
    }
  };

  const downloadPlainTextDocx = () => {
    try {
      downloadBytes(
        `${currentDocument?.title ?? "Dokumen"}.docx`,
        createRichDocx(editorHtml),
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      );
    } catch (cause) {
      setSaveStatus("error");
      setMessage(cause instanceof Error ? cause.message : "DOCX gagal dibuat.");
    }
  };

  const runEditorCommand = (command: string, value?: string) => {
    editorRef.current?.focus();
    window.document.execCommand(command, false, value);
    if (editorRef.current) {
      const html = editorRef.current.innerHTML;
      editorHtmlRef.current = html;
      setEditorHtml(html);
      editorRevisionRef.current += 1;
      dirtyRef.current = true;
      setDirty(true);
      setSaveStatus("dirty");
    }
  };

  const editorDocument = editorHtml ? new DOMParser().parseFromString(editorHtml, "text/html") : null;
  const editorText = editorDocument?.body.innerText ?? "";
  const wordCount = editorText.trim() ? editorText.trim().split(/\s+/).length : 0;
  const headings = editorDocument
    ? Array.from(editorDocument.body.querySelectorAll("h1,h2,h3")).map((heading) => heading.textContent?.trim() ?? "").filter(Boolean)
    : [];
  const visibleHeadings = headings.filter((heading) => heading.toLocaleLowerCase("id-ID").includes(navigationSearch.toLocaleLowerCase("id-ID")));

  if (editorVisible) {
    const statusText: Record<SaveStatus, string> = {
      idle: wordcraftReady ? "Dokumen siap" : wordcraftFailed ? "Editor teks siap" : "Memuat WordCraft...",
      saving: "Menyimpan...",
      saved: "Tersimpan",
      dirty: "Perubahan belum disimpan",
      error: "Gagal menyimpan",
    };
    return (
      <div className="notes-editor-page">
        <header className="word-app-titlebar">
          <div className="word-quick-actions">
            <button className="word-quick-back" onClick={closeEditor} aria-label="Kembali ke CatatanKu" title="Kembali ke CatatanKu"><ArrowLeft size={16} /></button>
            {wordcraftFailed && (
              <>
                <label className="word-autosave"><span>AutoSave</span><input type="checkbox" checked={autoSave} onChange={(event) => setAutoSave(event.target.checked)} /><i /></label>
                <button className="word-quick-icon" onClick={() => savePlainText(editorHtmlRef.current)} aria-label="Simpan" title="Simpan"><FileText size={15} /></button>
                <button className="word-quick-icon" onClick={() => runEditorCommand("undo")} aria-label="Urungkan" title="Urungkan"><Undo2 size={15} /></button>
                <button className="word-quick-icon" onClick={() => runEditorCommand("redo")} aria-label="Ulangi" title="Ulangi"><Redo2 size={15} /></button>
                <button className="word-quick-icon" aria-label="Opsi lainnya" title="Opsi lainnya"><MoreHorizontal size={17} /></button>
              </>
            )}
          </div>
          <div className="word-title-status">
            <strong>{currentDocument?.title ?? "Dokumen baru"}</strong>
            <span>— {message && saveStatus !== "error" ? message : statusText[saveStatus]}</span>
          </div>
          {wordcraftFailed ? (
            <>
              <label className="word-command-search"><Search size={14} /><input aria-label="Cari perintah" placeholder="Cari perintah dan bantuan" onKeyDown={(event) => {
                if (event.key === "Enter") {
                  const term = event.currentTarget.value.toLowerCase();
                  if (term.includes("tebal")) runEditorCommand("bold");
                  else if (term.includes("miring")) runEditorCommand("italic");
                  else if (term.includes("simpan")) savePlainText(editorHtmlRef.current);
                  else if (term.includes("judul")) runEditorCommand("formatBlock", "H1");
                  event.currentTarget.value = "";
                }
              }} /></label>
              <div className="word-account-actions"><button title="Komentar">Komentar</button><button title="Mode pengeditan">✎ Pengeditan⌄</button><button className="word-share-button" onClick={downloadPlainTextDocx}><Download size={13} /> Unduh</button></div>
            </>
          ) : (
            <div className="word-account-actions">
              <span className="wordcraft-credit">WordCraft {wordcraftVersion ?? "0.21.0"}</span>
            </div>
          )}
        </header>

        {wordcraftFailed && (
          <>
            <nav className="word-ribbon-tabs" aria-label="Pita perintah">
              {ribbonTabs.map((tab) => <button key={tab} role="tab" aria-selected={activeRibbonTab === tab} className={activeRibbonTab === tab ? "active" : ""} onClick={() => setActiveRibbonTab(tab)}>{tab}</button>)}
            </nav>

            <section className="word-ribbon" aria-label={`Perintah ${activeRibbonTab}`}>
              {activeRibbonTab === "Home" || activeRibbonTab === "Review" ? (
                <>
                  <div className="word-ribbon-group word-clipboard-group"><button onMouseDown={(event) => event.preventDefault()} onClick={() => runEditorCommand("paste")}><FileText size={20} />Paste</button><div><button onMouseDown={(event) => event.preventDefault()} onClick={() => runEditorCommand("cut")}>✂ Cut</button><button onMouseDown={(event) => event.preventDefault()} onClick={() => runEditorCommand("copy")}>▢ Copy</button><button onMouseDown={(event) => event.preventDefault()} onClick={() => runEditorCommand("formatBlock", "P")}>Format</button></div><small>Clipboard</small></div>
                  <div className="word-ribbon-group word-font-group"><div className="word-control-row"><select aria-label="Jenis huruf" defaultValue="Arial" onChange={(event) => runEditorCommand("fontName", event.target.value)}><option>Arial</option><option>Calibri</option><option>Georgia</option><option>Times New Roman</option><option>Verdana</option></select><select aria-label="Ukuran huruf" defaultValue="12" onChange={(event) => runEditorCommand("fontSize", event.target.value === "12" ? "3" : event.target.value === "14" ? "4" : event.target.value === "16" ? "5" : "6")}><option value="10">10</option><option value="12">12</option><option value="14">14</option><option value="16">16</option><option value="20">20</option><option value="24">24</option><option value="32">32</option></select></div><div className="word-format-row"><button title="Tebal" aria-label="Tebal" onMouseDown={(event) => event.preventDefault()} onClick={() => runEditorCommand("bold")}><Bold size={15} /></button><button title="Miring" aria-label="Miring" onMouseDown={(event) => event.preventDefault()} onClick={() => runEditorCommand("italic")}><Italic size={15} /></button><button title="Garis bawah" aria-label="Garis bawah" onMouseDown={(event) => event.preventDefault()} onClick={() => runEditorCommand("underline")}><Underline size={15} /></button><button title="Coret" aria-label="Coret" onMouseDown={(event) => event.preventDefault()} onClick={() => runEditorCommand("strikeThrough")}><Strikethrough size={15} /></button><button title="Warna teks" aria-label="Warna teks" className="word-color-tool" onMouseDown={(event) => event.preventDefault()} onClick={() => runEditorCommand("foreColor", "#c43d2d")}>A<i /></button><button title="Sorot teks" aria-label="Sorot teks" onMouseDown={(event) => event.preventDefault()} onClick={() => runEditorCommand("hiliteColor", "#fff2a8")}><Highlighter size={15} /></button></div><small>Font</small></div>
                  <div className="word-ribbon-group word-paragraph-group"><div className="word-format-row"><button title="Rata kiri" aria-label="Rata kiri" onMouseDown={(event) => event.preventDefault()} onClick={() => runEditorCommand("justifyLeft")}><AlignLeft size={16} /></button><button title="Rata tengah" aria-label="Rata tengah" onMouseDown={(event) => event.preventDefault()} onClick={() => runEditorCommand("justifyCenter")}><AlignCenter size={16} /></button><button title="Rata kanan" aria-label="Rata kanan" onMouseDown={(event) => event.preventDefault()} onClick={() => runEditorCommand("justifyRight")}><AlignRight size={16} /></button><button title="Kurangi inden" aria-label="Kurangi inden" onMouseDown={(event) => event.preventDefault()} onClick={() => runEditorCommand("outdent")}><IndentDecrease size={15} /></button><button title="Tambah inden" aria-label="Tambah inden" onMouseDown={(event) => event.preventDefault()} onClick={() => runEditorCommand("indent")}><IndentIncrease size={15} /></button></div><div className="word-format-row"><button title="Daftar berpoin" aria-label="Daftar berpoin" onMouseDown={(event) => event.preventDefault()} onClick={() => runEditorCommand("insertUnorderedList")}><List size={16} /></button><button title="Daftar bernomor" aria-label="Daftar bernomor" onMouseDown={(event) => event.preventDefault()} onClick={() => runEditorCommand("insertOrderedList")}><ListOrdered size={16} /></button><button title="Kurangi inden paragraf" aria-label="Kurangi inden paragraf" onMouseDown={(event) => event.preventDefault()} onClick={() => runEditorCommand("outdent")}><Minus size={15} /></button><button title="Warna sorot" aria-label="Warna sorot" onMouseDown={(event) => event.preventDefault()} onClick={() => runEditorCommand("hiliteColor", "#fff2a8")}><Highlighter size={15} /></button></div><small>Paragraph</small></div>
                  <div className="word-ribbon-group word-styles-group"><button className="word-style-card selected" onMouseDown={(event) => event.preventDefault()} onClick={() => runEditorCommand("formatBlock", "P")}><strong>AaBbCcDd</strong><small>Normal</small></button><button className="word-style-card" onMouseDown={(event) => event.preventDefault()} onClick={() => runEditorCommand("formatBlock", "H1")}><strong>Heading</strong><small>Heading 1</small></button><button className="word-style-card" onMouseDown={(event) => event.preventDefault()} onClick={() => runEditorCommand("formatBlock", "H2")}><strong>Heading</strong><small>Heading 2</small></button><small>Styles</small></div>
                  <div className="word-ribbon-group word-editing-group"><button onClick={() => setNavigationTab("Results")}><Search size={14} /> Find</button><button onClick={() => setNavigationTab("Results")}>Replace</button><button onClick={() => setNavigationTab("Headings")}>Select</button><small>Editing</small></div>
                </>
              ) : activeRibbonTab === "Insert" ? (
                <>
                  <div className="word-ribbon-group"><button onMouseDown={(event) => event.preventDefault()} onClick={() => runEditorCommand("insertHTML", "<h1>Judul</h1>")}><Heading1 size={18} /> Judul</button><button onMouseDown={(event) => event.preventDefault()} onClick={() => runEditorCommand("insertHTML", "<hr><p></p>")}><Minus size={18} /> Garis</button><small>Pages</small></div>
                  <div className="word-ribbon-group"><button onMouseDown={(event) => event.preventDefault()} onClick={() => runEditorCommand("insertUnorderedList")}><List size={18} /> Daftar</button><button onMouseDown={(event) => event.preventDefault()} onClick={() => runEditorCommand("insertOrderedList")}><ListOrdered size={18} /> Nomor</button><small>Lists</small></div>
                </>
              ) : activeRibbonTab === "View" ? (
                <div className="word-ribbon-group"><button onClick={() => setZoom(Math.max(60, zoom - 10))}><Minus size={16} /> Perkecil</button><button onClick={() => setZoom(Math.min(160, zoom + 10))}>Perbesar <Plus size={16} /></button><button onClick={() => setNavigationVisible(!navigationVisible)}>Navigation Pane</button><small>View</small></div>
              ) : (
                <div className="word-ribbon-group word-ribbon-hint"><span>{activeRibbonTab === "File" ? "Kelola dan simpan dokumen" : `${activeRibbonTab} · alat dokumen`}</span><button onClick={() => savePlainText(editorHtmlRef.current)}><FileText size={15} /> Simpan</button><button onClick={downloadPlainTextDocx}><Download size={15} /> Unduh DOCX</button></div>
              )}
            </section>
          </>
        )}

        {wordcraftFailed && (
          <section className="notes-word-workspace" aria-label="Editor CatatanKu">
            {navigationVisible && <aside className="word-navigation">
              <div className="word-navigation-heading"><strong>Navigation</strong><button title="Tutup navigasi" aria-label="Tutup navigasi" onClick={() => setNavigationVisible(false)}><X size={14} /></button></div>
              <label className="word-navigation-search"><Search size={13} /><input aria-label="Cari dokumen" placeholder="Search document" value={navigationSearch} onChange={(event) => setNavigationSearch(event.target.value)} /></label>
              <div className="word-navigation-tabs">{(["Headings", "Pages", "Results"] as const).map((tab) => <button key={tab} className={navigationTab === tab ? "selected" : ""} onClick={() => setNavigationTab(tab)}>{tab}</button>)}</div>
              {navigationTab === "Headings" && <div className="word-navigation-list">{visibleHeadings.length ? visibleHeadings.map((heading, index) => <button key={`${heading}-${index}`} onClick={() => {
                const target = Array.from(editorRef.current?.querySelectorAll("h1,h2,h3") ?? []).find((item) => item.textContent?.trim() === heading);
                target?.scrollIntoView({ behavior: "smooth", block: "center" });
                if (target instanceof HTMLElement) target.focus();
              }}><Heading2 size={12} />{heading}</button>) : <span>Tidak ada heading. Gunakan gaya Heading 1 untuk navigasi.</span>}</div>}
              {navigationTab === "Pages" && <div className="word-navigation-list"><button onClick={() => editorRef.current?.scrollTo({ top: 0, behavior: "smooth" })}><File size={13} /> Halaman 1 · {wordCount} kata</button></div>}
              {navigationTab === "Results" && <div className="word-navigation-list">{navigationSearch ? (editorText.toLowerCase().includes(navigationSearch.toLowerCase()) ? <span>Ditemukan di dokumen ini</span> : <span>Tidak ada hasil yang cocok</span>) : <span>Ketik kata untuk mencari di dokumen.</span>}</div>}
            </aside>}
            <main className="word-document-stage">
              <div className="word-page-ruler"><span>↔</span><i /><i /><i /><i /><i /><i /><i /><i /></div>
              {plainTextLoadError ? (
                <div className="notes-plain-error" role="alert"><strong>Dokumen ini tidak bisa dibuka dalam editor teks</strong><span>{plainTextLoadError}</span>{currentDocument && <button className="secondary-button" onClick={() => void downloadDocument(currentDocument)}>Unduh berkas asli</button>}</div>
              ) : !plainTextReady ? (
                <div className="wordcraft-loading"><LoaderCircle size={19} className="spin" /> Menyiapkan editor lokal…</div>
              ) : (
                <div className="word-page-scroll">
                  <article className="word-paper" style={{ width: `${Math.round(698 * zoom / 100)}px`, minHeight: `${Math.round(870 * zoom / 100)}px` }}>
                    <div
                      ref={editorRef}
                      className="word-document-content"
                      role="textbox"
                      aria-label="Isi dokumen"
                      aria-multiline="true"
                      contentEditable
                      suppressContentEditableWarning
                      spellCheck
                      onInput={(event) => {
                        const html = event.currentTarget.innerHTML;
                        editorHtmlRef.current = html;
                        editorRevisionRef.current += 1;
                        setEditorHtml(html);
                        dirtyRef.current = true;
                        setDirty(true);
                        setSaveStatus("dirty");
                        setMessage(null);
                      }}
                    />
                  </article>
                </div>
              )}
            </main>
          </section>
        )}
        {!wordcraftFailed && !wordcraftReady && <div className="wordcraft-loading"><LoaderCircle size={19} className="spin" /> Memuat editor WordCraft…</div>}
        {message && saveStatus === "error" && <div className="editor-toast toast-error" role="status">{message}</div>}
        {wordcraftFailed && (
          <footer className="word-statusbar">
            <span>Page 1 of {Math.max(1, Math.ceil(editorText.length / 3000))}</span><span>{wordCount} of {wordCount} words</span><span>Indonesia</span>
            <span className="word-status-spacer" /><button onClick={() => setNavigationTab("Pages")}>▢ Fokus</button><button title="Tata letak halaman">▧</button><button title="Tampilan Web">◉</button>
            <button onClick={() => setZoom(Math.max(60, zoom - 10))} aria-label="Perkecil zoom">−</button><input aria-label="Zoom" type="range" min="60" max="160" step="10" value={zoom} onChange={(event) => setZoom(Number(event.target.value))} /><button onClick={() => setZoom(Math.min(160, zoom + 10))} aria-label="Perbesar zoom">+</button><span>{zoom}%</span>
            <button className="word-status-save" onClick={() => savePlainText(editorHtmlRef.current)} disabled={!dirty || saveStatus === "saving"}>{saveStatus === "saving" ? <LoaderCircle size={13} className="spin" /> : <Check size={13} />}{saveStatus === "saving" ? "Menyimpan..." : dirty ? "Belum disimpan" : autoSave ? "Disimpan" : "Simpan"}</button>
          </footer>
        )}
        {!wordcraftFailed && (
          <iframe
            key={editorSessionKey}
            ref={iframeRef}
            className={`wordcraft-frame${wordcraftReady ? " is-ready" : ""}`}
            title="Editor dokumen WordCraft"
            src={`${window.location.origin}/wordcraft/index.html?host=parent`}
            onLoad={(event) => {
              const frameDocument = event.currentTarget.contentDocument;
              if (frameDocument && !frameDocument.getElementById("wordcraft_canvas")) {
                const pending = pendingOpenRef.current;
                if (pending) void enterPlainTextMode(pending.document, pending.bytes, "Bundle editor WordCraft tidak tersedia; editor CatatanKu aktif.");
              }
            }}
            allow="clipboard-read; clipboard-write"
          />
        )}
      </div>
    );
  }

  return (
    <div className="notes-library">
      <input ref={importInputRef} className="visually-hidden" type="file" accept={supportedFiles} onChange={(event) => void importFile(event)} />
      <header className="notes-library-heading">
        <div>
          <div className="eyebrow">RUANG BELAJAR · PRODUKTIVITAS</div>
          <h1>CatatanKu</h1>
          <p>Editor dokumen offline (DOCX) dan ruang catatan sekolahmu.</p>
        </div>
        <div className="notes-heading-actions">
          <button className="secondary-button" onClick={() => importInputRef.current?.click()} disabled={busy}><Upload size={15} /> Buka dokumen</button>
          <button className="primary-button" onClick={() => { setNewTitle(""); setSelectedTemplate("blank"); setTemplateDialog(true); }} disabled={busy}><Plus size={16} /> Dokumen baru</button>
        </div>
      </header>

      {error && <div className="error-banner" role="alert">{error}</div>}
      {busy && <div className="notes-busy"><LoaderCircle size={16} className="spin" /> Menyiapkan dokumen...</div>}

      <section className="notes-toolbar panel">
        <label className="notes-search"><Search size={16} /><input aria-label="Cari dokumen" placeholder="Cari dokumen..." value={search} onChange={(event) => setSearch(event.target.value)} />{search && <button className="clear-search" onClick={() => setSearch("")} aria-label="Hapus pencarian"><X size={14} /></button>}</label>
        <div className="notes-filter-tabs" role="tablist" aria-label="Filter dokumen">
          {filters.map((item) => <button key={item.id} role="tab" aria-selected={filter === item.id} className={filter === item.id ? "selected" : ""} onClick={() => setFilter(item.id)}>{item.label}</button>)}
        </div>
        <span className="notes-count">{documents.length} dokumen</span>
      </section>

      <section className="notes-library-content">
        <div className="notes-section-heading"><div><h2>{filter === "pinned" ? "Dokumen disematkan" : filter === "favorites" ? "Dokumen favorit" : filter === "exports" ? "Berkas ekspor" : "Dokumen terbaru"}</h2><p>{notesStorageDescription}</p></div><div className="local-badge"><i /> Lokal</div></div>
        {loading ? (
          <div className="notes-empty panel"><LoaderCircle size={20} className="spin" /><span>Memuat dokumen...</span></div>
        ) : error && documents.length === 0 ? (
          <div className="notes-empty panel"><FolderOpen size={24} /><strong>Perpustakaan dokumen belum tersedia</strong><span>Periksa izin penyimpanan lokal pada perangkat ini, lalu coba muat ulang aplikasi.</span></div>
        ) : documents.length === 0 ? (
          <div className="notes-empty panel"><div className="notes-empty-icon"><FilePlus2 size={25} /></div><strong>{search || filter !== "all" ? "Tidak ada dokumen yang cocok" : "Mulai dengan dokumen pertamamu"}</strong><span>{search || filter !== "all" ? "Coba kata pencarian atau filter lain." : "Pilih template atau buka dokumen yang sudah ada."}</span>{!search && filter === "all" && <button className="primary-button" onClick={() => setTemplateDialog(true)}><Plus size={15} /> Buat dokumen</button>}</div>
        ) : (
          <div className="notes-document-grid">
            {documents.map((document) => {
              const isPdf = document.format === "pdf" || document.format === "png";
              return (
                <article className={`notes-document-card panel${document.is_export ? " exported" : ""}`} key={document.id}>
                  <div className="notes-document-card-top"><div className={`document-format format-${document.format}`}>{formatLabel(document.format)}</div><div className="document-flags">{Boolean(document.is_pinned) && <Pin size={14} fill="currentColor" />} {Boolean(document.is_favorite) && <Star size={15} fill="currentColor" />}</div></div>
                  <button className="document-open" onClick={() => isPdf ? void downloadDocument(document) : void openDocument(document)} disabled={busy}>
                    <h3>{document.title}</h3>
                    <span>{document.is_export ? "Ekspor · " : ""}{document.template === "import" ? "Dokumen diimpor" : documentTemplates.find((item) => item.id === document.template)?.label ?? "Dokumen"} · {documentDate(document.updated_at)}</span>
                  </button>
                  <div className="notes-card-actions">
                    <button className="icon-button" aria-label={`${document.is_pinned ? "Lepas sematan" : "Sematkan"} ${document.title}`} title={document.is_pinned ? "Lepas sematan" : "Sematkan"} onClick={() => void toggleFlag(document, "is_pinned")}><Pin size={15} /></button>
                    <button className="icon-button" aria-label={`${document.is_favorite ? "Hapus favorit" : "Jadikan favorit"} ${document.title}`} title={document.is_favorite ? "Hapus favorit" : "Jadikan favorit"} onClick={() => void toggleFlag(document, "is_favorite")}><Star size={15} /></button>
                    {!document.is_export && <button className="icon-button" aria-label={`Ubah nama ${document.title}`} title="Ubah nama" onClick={() => void renameDocument(document)}><Pencil size={15} /></button>}
                    {isPdf && <button className="icon-button" aria-label={`Unduh ${document.title}`} title="Unduh" onClick={() => void downloadDocument(document)}><ArrowDownToLine size={15} /></button>}
                    <button className="icon-button notes-delete-button" aria-label={`Hapus ${document.title}`} title="Hapus dokumen" onClick={() => void removeDocument(document)}><Trash2 size={15} /></button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <footer className="notes-library-footer"><span><Clock3 size={14} /> {documents.length ? "Dokumen terbaru berada di urutan teratas" : "Mendukung DOCX, ODT, RTF, HTML, Markdown, dan TXT"}</span><span className="wordcraft-credit">CatatanKu · Tersimpan offline (IndexedDB) & ekspor DOCX</span></footer>

      {templateDialog && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) setTemplateDialog(false); }}>
          <section className="editor-modal template-modal" role="dialog" aria-modal="true" aria-labelledby="template-title">
            <header className="modal-heading"><div><div className="eyebrow">CATATANKU</div><h2 id="template-title">Buat dokumen</h2></div><button className="icon-button" aria-label="Tutup" onClick={() => setTemplateDialog(false)} disabled={busy}><X size={18} /></button></header>
            <form onSubmit={(event) => void createDocument(event)}>
              <label className="form-field"><span>Nama dokumen *</span><input autoFocus required maxLength={100} placeholder="Contoh: Catatan Matematika" value={newTitle} onChange={(event) => setNewTitle(event.target.value)} /></label>
              <label className="form-field template-select"><span>Mulai dari template</span><select value={selectedTemplate} onChange={(event) => setSelectedTemplate(event.target.value)}>{documentTemplates.map((template) => <option value={template.id} key={template.id}>{template.label} — {template.description}</option>)}</select></label>
              {error && <div className="error-banner modal-error" role="alert">{error}</div>}
              <footer className="modal-actions"><button className="secondary-button" type="button" onClick={() => setTemplateDialog(false)} disabled={busy}>Batal</button><button className="primary-button" type="submit" disabled={busy}>{busy ? <LoaderCircle size={15} className="spin" /> : <FilePlus2 size={15} />}{busy ? "Menyiapkan..." : "Buat dan buka"}</button></footer>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
