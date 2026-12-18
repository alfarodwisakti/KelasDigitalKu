# KelasDigitalku

KelasDigitalku is a Windows-first desktop workspace for school planning and
productivity. The application is being delivered in stages; the current version
contains the desktop/frontend foundation and the first academic workflows.

## Current stage

Implemented:

- Tauri 2 desktop shell configuration for Windows MSI and NSIS bundles.
- Indonesian sidebar navigation and responsive dashboard.
- Versioned local SQLite migrations and dashboard reads for assignments, group
  tasks, and today's lesson schedule.
- Searchable and filterable local CRUD for lesson schedules, assignments, chores,
  uniforms, books to bring, collected books, and group assignments.
- Schedule-derived book suggestions, plus manually managed checklist entries.
- Form validation, edit/delete confirmations, explicit storage errors, and
  dashboard refreshes after academic data changes.
- CatatanKu document library, DOCX-based school templates, supported-format
  imports, pinned/favorite/recent lists, and local WordCraft 0.21.0 iframe bridge.
- WordCraft 0.21.0 source preservation, license notices, and a reproducible
  WebAssembly build command.

Not implemented yet: automated reminders, academic calendar, document recovery,
custom folders, database backup/restore, and installer verification. When the
WordCraft WebAssembly bundle is unavailable, CatatanKu provides a local text
editor with automatic saving and DOCX export; rich formatting requires WordCraft.
Modules outside the academic workflows and CatatanKu are intentionally marked as
upcoming rather than represented as finished features.

## Development requirements

- Node.js and npm
- Rust toolchain (1.95+ for WordCraft 0.21.0 and Tauri desktop app)
- Microsoft C++ Build Tools with Windows SDK
- WebView2 Runtime
- Optional rich-text editor: Rust `wasm32-unknown-unknown` target and Trunk

Start the desktop shell with the built-in CatatanKu text editor:

```powershell
npm install
npm run tauri dev
```

To enable the full WordCraft 0.21.0 rich-text editor, build its optional WebAssembly
bundle before starting the desktop shell:

```powershell
npm run build:wordcraft
npm run tauri dev
```

Build the frontend or Windows installer:

```powershell
npm run build:desktop
npm run tauri build
```

`npm run dev` alone serves the frontend for UI work. Academic workflows still
require Tauri's native SQLite plugin. CatatanKu uses browser IndexedDB in this
mode, so its document library, local imports, text editor, and DOCX export remain
usable for preview. Rich document editing requires the optional WebAssembly
bundle; the Tauri development and production commands do not require it.

## Architecture and licensing

See [ARCHITECTURE.md](./ARCHITECTURE.md) for the WordCraft analysis and staged
integration plan. The supplied upstream source (WordCraft 0.21.0) and its licenses
are preserved under `vendor/wordcraft-0.21.0`; see
[THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).
