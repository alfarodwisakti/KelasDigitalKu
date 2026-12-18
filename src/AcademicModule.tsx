import { useEffect, useMemo, useState, type FormEvent } from "react";
import { CalendarDays, Check, ChevronLeft, LoaderCircle, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import {
  academicEntities,
  weekdayLabel,
  type AcademicEntity,
  type AcademicField,
} from "./academic-data";
import {
  deleteAcademicRecord,
  loadAcademicRecords,
  saveAcademicRecord,
  type AcademicRecord,
} from "./db";

interface AcademicModuleProps {
  entity: AcademicEntity;
  onDataChanged: () => void;
  onBack: () => void;
}

const primaryFields: Record<AcademicEntity, string> = {
  schedule: "subject",
  assignments: "title",
  chores: "team_name",
  uniforms: "uniform",
  books: "name",
  collectedBooks: "name",
  groupTasks: "title",
};

const secondaryLabels: Record<string, string> = {
  teacher: "Guru",
  room: "Ruang",
  due_at: "Tenggat",
  assigned_at: "Diberikan",
  status: "Status",
  priority: "Prioritas",
  members: "Anggota",
  responsibilities: "Pembagian tugas",
  tasks: "Tugas piket",
  attributes: "Atribut",
  category: "Kategori",
  notes: "Catatan",
  starts_at: "Mulai",
  ends_at: "Selesai",
};

const translatedValues: Record<string, string> = {
  not_started: "Belum dikerjakan",
  in_progress: "Sedang dikerjakan",
  done: "Selesai",
  submitted: "Dikumpulkan",
  low: "Rendah",
  normal: "Normal",
  high: "Tinggi",
  textbook: "Buku paket",
  worksheet: "LKS",
  notebook: "Buku catatan",
  stationery: "Alat tulis",
  other: "Perlengkapan khusus",
  needed: "Belum disiapkan",
  packed: "Sudah disiapkan",
  pending: "Belum dikumpulkan",
  returned: "Dikembalikan",
};

function initialValues(fields: AcademicField[]): Record<string, string> {
  return Object.fromEntries(
    fields.map((field) => [field.key, field.kind === "select" ? field.options?.[0]?.value ?? "" : ""]),
  );
}

function valuesFromRecord(record: AcademicRecord, fields: AcademicField[]): Record<string, string> {
  return Object.fromEntries(fields.map((field) => [field.key, String(record[field.key] ?? "")]));
}

function displayDate(value: string): string {
  const parsed = new Date(`${value}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" }).format(parsed);
}

function displayValue(field: AcademicField | undefined, raw: string | number | boolean | null | undefined): string {
  if (raw === null || raw === "") return "";
  const value = String(raw);
  if (field?.key === "weekday") return weekdayLabel(value);
  if (field?.kind === "date") return displayDate(value);
  return field?.options?.find((option) => option.value === value)?.label ?? translatedValues[value] ?? value;
}

export default function AcademicModule({ entity, onDataChanged, onBack }: AcademicModuleProps) {
  const config = academicEntities[entity];
  const [records, setRecords] = useState<AcademicRecord[]>([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<AcademicRecord | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [values, setValues] = useState<Record<string, string>>(() => initialValues(config.fields));

  useEffect(() => {
    let active = true;
    setLoading(true);
    loadAcademicRecords(entity, search, filter)
      .then((result) => {
        if (active) {
          setRecords(result);
          setError(null);
        }
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Data tidak dapat dimuat.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [entity, search, filter]);

  const fieldMap = useMemo(() => new Map(config.fields.map((field) => [field.key, field])), [config.fields]);

  const startCreate = () => {
    setEditing(null);
    setValues(initialValues(config.fields));
    setError(null);
    setModalOpen(true);
  };

  const startEdit = (record: AcademicRecord) => {
    setEditing(record);
    setValues(valuesFromRecord(record, config.fields));
    setError(null);
    setModalOpen(true);
  };

  const closeModal = () => {
    if (!saving) setModalOpen(false);
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (entity === "schedule" && values.starts_at >= values.ends_at) {
      setError("Jam selesai harus lebih akhir daripada jam mulai.");
      return;
    }

    setSaving(true);
    try {
      await saveAcademicRecord(entity, values, editing?.id);
      const nextRecords = await loadAcademicRecords(entity, search, filter);
      setRecords(nextRecords);
      setModalOpen(false);
      onDataChanged();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Data gagal disimpan.");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (record: AcademicRecord) => {
    const name = String(record[primaryFields[entity]] ?? "data ini");
    if (!window.confirm(`Hapus "${name}"? Data yang dihapus tidak dapat dikembalikan.`)) return;
    setError(null);
    try {
      await deleteAcademicRecord(entity, record.id);
      setRecords((current) => current.filter((item) => item.id !== record.id));
      onDataChanged();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Data gagal dihapus.");
    }
  };

  const fieldValue = (field: AcademicField | undefined, value: string | number | boolean | null | undefined): string => {
    return displayValue(field, value);
  };

  return (
    <div className="academic-page">
      <div className="academic-heading">
        <div>
          <div className="eyebrow">RUANG BELAJAR · AKADEMIK</div>
          <h1>{config.title}</h1>
          <p>{config.description}</p>
        </div>
        <button className="primary-button" onClick={startCreate}><Plus size={16} /> Tambah data</button>
      </div>

      <section className="academic-toolbar panel">
        <label className="academic-search">
          <Search size={16} />
          <input
            aria-label={`Cari ${config.title}`}
            placeholder="Cari data..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          {search && <button className="clear-search" onClick={() => setSearch("")} aria-label="Hapus pencarian"><X size={14} /></button>}
        </label>
        {config.filterOptions && (
          <label className="filter-field">
            <span>Filter status</span>
            <select aria-label="Filter status" value={filter} onChange={(event) => setFilter(event.target.value)}>
              <option value="">Semua</option>
              {config.filterOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </label>
        )}
        <div className="record-count">{records.length} {records.length === 1 ? "data" : "data"}</div>
      </section>

      {error && !modalOpen && <div className="error-banner" role="alert">{error}</div>}

      {loading ? (
        <div className="academic-loading"><LoaderCircle size={20} className="spin" /> Memuat data lokal…</div>
      ) : error && records.length === 0 ? (
        <section className="academic-empty panel">
          <div className="empty-icon"><CalendarDays size={23} /></div>
          <h2>Data belum dapat dimuat</h2>
          <p>Periksa penyimpanan lokal, lalu buka kembali modul ini.</p>
        </section>
      ) : records.length === 0 ? (
        <section className="academic-empty panel">
          <div className="empty-icon"><CalendarDays size={23} /></div>
          <h2>{search || filter ? "Data tidak ditemukan" : config.emptyTitle}</h2>
          <p>{search || filter ? "Coba ubah kata pencarian atau filter." : config.emptyDescription}</p>
          {!search && !filter && <button className="secondary-button" onClick={startCreate}><Plus size={15} /> Tambah data pertama</button>}
        </section>
      ) : (
        <div className="academic-list">
          {records.map((record) => {
            const primary = fieldMap.get(primaryFields[entity]);
            const details = config.summaryFields
              .filter((key) => key !== primaryFields[entity] && key !== "weekday")
              .map((key) => ({ key, value: record[key], field: fieldMap.get(key) }))
              .filter((item) => item.value !== null && item.value !== undefined && item.value !== false && item.value !== "");
            const weekday = entity === "assignments" || entity === "collectedBooks" || entity === "groupTasks"
              ? null
              : weekdayLabel(String(record.weekday ?? ""));
            return (
              <article className="academic-card panel" key={record.id}>
                <div className="academic-card-main">
                  <div className="academic-card-title">
                    <div className="academic-card-icon"><CalendarDays size={17} /></div>
                    <div>
                      <h2>{fieldValue(primary!, record[primaryFields[entity]])}</h2>
                      {weekday && <span>{weekday}{entity === "schedule" && record.starts_at ? ` · ${record.starts_at}` : ""}</span>}
                    </div>
                  </div>
                  {details.length > 0 && (
                    <div className="academic-details">
                      {details.map(({ key, value, field }) => (
                        <div className="academic-detail" key={key}>
                          <span>{secondaryLabels[key] ?? field?.label ?? key}</span>
                          <strong className={key === "notes" || key === "members" || key === "responsibilities" || key === "tasks" ? "multiline-detail" : undefined}>
                            {fieldValue(field!, value)}
                          </strong>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <div className="academic-card-actions">
                  {record.is_suggested ? <span className="status-pill status-suggested">Dari jadwal</span> : <>
                    {record.status && <span className={`status-pill status-${record.status}`}>{translatedValues[String(record.status)] ?? fieldValue(fieldMap.get("status")!, record.status)}</span>}
                    <button className="icon-button" onClick={() => startEdit(record)} aria-label={`Ubah ${String(record[primaryFields[entity]])}`}><Pencil size={16} /></button>
                    <button className="icon-button delete-action" onClick={() => void remove(record)} aria-label={`Hapus ${String(record[primaryFields[entity]])}`}><Trash2 size={16} /></button>
                  </>}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <footer className="academic-footer"><span className={error ? "storage-error" : ""}><Check size={14} /> {error ? "Penyimpanan lokal belum terhubung" : "Data disimpan lokal di perangkat ini"}</span><button className="text-button" onClick={onBack}><ChevronLeft size={14} /> Kembali ke Dashboard</button></footer>

      {modalOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) closeModal(); }}>
          <section className="editor-modal" role="dialog" aria-modal="true" aria-labelledby="editor-title">
            <header className="modal-heading">
              <div><div className="eyebrow">DATA AKADEMIK</div><h2 id="editor-title">{editing ? "Ubah data" : "Tambah data"} · {config.title}</h2></div>
              <button className="icon-button" onClick={closeModal} aria-label="Tutup" disabled={saving}><X size={18} /></button>
            </header>
            <form onSubmit={(event) => void submit(event)}>
              <div className="form-grid">
                {config.fields.map((field) => (
                  <label className={`form-field${field.kind === "textarea" ? " form-field-wide" : ""}`} key={field.key}>
                    <span>{field.label}{field.required && <i> *</i>}</span>
                    {field.kind === "textarea" ? (
                      <textarea
                        required={field.required}
                        rows={3}
                        placeholder={field.placeholder}
                        value={values[field.key] ?? ""}
                        onChange={(event) => setValues((current) => ({ ...current, [field.key]: event.target.value }))}
                      />
                    ) : field.kind === "select" ? (
                      <select
                        required={field.required}
                        value={values[field.key] ?? ""}
                        onChange={(event) => setValues((current) => ({ ...current, [field.key]: event.target.value }))}
                      >
                        {field.options?.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}
                      </select>
                    ) : (
                      <input
                        type={field.kind}
                        required={field.required}
                        placeholder={field.placeholder}
                        value={values[field.key] ?? ""}
                        onChange={(event) => setValues((current) => ({ ...current, [field.key]: event.target.value }))}
                      />
                    )}
                  </label>
                ))}
              </div>
              {error && <div className="error-banner modal-error" role="alert">{error}</div>}
              <footer className="modal-actions">
                <button className="secondary-button" type="button" onClick={closeModal} disabled={saving}>Batal</button>
                <button className="primary-button" type="submit" disabled={saving}>
                  {saving ? <LoaderCircle size={15} className="spin" /> : <Check size={15} />}
                  {saving ? "Menyimpan..." : "Simpan"}
                </button>
              </footer>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
