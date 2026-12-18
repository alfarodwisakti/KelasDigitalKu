# KelasDigitalku architecture

## Product shape

KelasDigitalku is a Windows-first offline desktop application. The desktop shell owns
local data, file access, and notifications; the React UI is only a client of those
native capabilities.

```text
Tauri 2 (Windows shell)
├── React + TypeScript (navigation, dashboard, academic modules)
├── SQLite (local academic data, migrations, backup/restore)
├── Windows notifications (reminders, later phase)
└── CatatanKu
    └── WordCraft 0.21.0 WebAssembly runner (official WordCraft UI and document engine)
        └── same-origin iframe host bridge ↔ parent app ↔ SQLite document store
```

## WordCraft findings

The supplied source is WordCraft 0.21.0, a Rust/egui word processor licensed under
MIT OR Apache-2.0. Its source is preserved without modification under
[`vendor/wordcraft-0.21.0`](./vendor/wordcraft-0.21.0); the upstream `LICENSE-MIT`,
`LICENSE-APACHE`, `NOTICE`, and `ATTRIBUTION.md` remain alongside it.

The workspace is layered: geometry and document model; layout, DOCX and other
formats; rendering/PDF; editor engine; egui UI; then desktop, CLI, and web apps.
The desktop and browser entry points both instantiate the same `WordApp`. The
browser runner (`apps/wordcraft-web`) supports an iframe host mode
(`?host=parent`) and a page host mode (`data-host="page"`) via `craft-web-host`
that exchanges document open/save messages with its same-origin parent. This is
the intended integration seam for CatatanKu: WordCraft remains the editor, while
KelasDigitalku owns local document metadata and persistence.

Upstream describes DOCX read/write, legacy DOC import, PDF export, ODT, RTF, HTML,
Markdown, LaTeX, and TXT support, along with tables, references, review/track
changes, and document templates. Browser mode does not provide the desktop TCP
control channel and uses browser file/save services (or host-managed saves in
`?host=parent` mode). WordCraft 0.21.0 web build requires Rust 1.95+,
`wasm32-unknown-unknown`, and Trunk.

## Runtime and data boundaries

- Tauri/React handles desktop navigation and user experience.
- SQLite is the source of truth for academic records and CatatanKu document
  metadata. Document bytes are managed files below the application data directory,
  not remote uploads. The filesystem plugin is narrowly scoped to that folder.
- When CatatanKu runs in a regular browser preview, its metadata and document bytes
  are stored together in IndexedDB; this fallback is separate from the desktop
  SQLite/filesystem store.
- WordCraft WebAssembly owns document editing and format conversion. The host
  bridge persists document bytes and metadata through the desktop backend. It
  validates the iframe origin/source and uses WordCraft's documented
  `wordcraft:open`, `wordcraft:save`, `wordcraft:dirty`, `wordcraft:ready`, and
  `wordcraft:failed` messages.
- If the WordCraft bundle is unavailable, CatatanKu opens a local text editor,
  extracts text from supported document formats, autosaves edits, and creates a
  DOCX file locally. This fallback preserves text, not rich formatting.
- No academic content is sent to a remote service.
- Database changes are versioned migrations. Deletion, backup, restore, and
  import/export operations will be explicit and recoverable.

## Delivery stages

1. **Foundation (complete):** Tauri/React shell, Indonesian navigation, local
   SQLite migration, dashboard queries and empty/loading/error states.
2. **Academic workflows (implemented; desktop runtime validation pending):**
   schedule, assignments, chores, uniforms, books, collected items, and group
   assignments with searchable CRUD, filters, validation, and confirmation
   before deletion. Books entered in a lesson schedule also appear as suggested
   items in the bring-list; manually adding the same subject/item enables
   checklist tracking.
3. **Calendar and reminders:** integrated academic calendar and configurable
   Windows notifications.
4. **CatatanKu integration (implemented; desktop runtime validation pending):**
   build the supplied WordCraft 0.21.0 web runner and connect its iframe host bridge to
   the Tauri document store. Browser previews use IndexedDB for the document
   library and bytes. When WordCraft is not built, the text-editor fallback
   supports local edits, autosave, and DOCX export. The library includes
   supported-format import, starter DOCX templates, pin/favorite/recent lists,
   and local export files.
5. **Document library hardening:** recovery, folders, richer templates,
   backup/restore, and broader import/export workflows.
6. **Hardening and distribution:** tests, backup/restore, performance, Windows
   installer, and end-user documentation.

## Environment limitation

This workspace currently has Node.js/npm but no Rust/Cargo toolchain. Frontend
compilation can be checked independently, and CatatanKu's text editor works
without WordCraft. Running the native Tauri shell, exercising its SQLite and
filesystem plugins, building the optional WordCraft WebAssembly editor, and
producing the Windows installer still require Rust (1.95+) and Windows build tools.
WordCraft additionally requires the `wasm32-unknown-unknown` target and Trunk.
