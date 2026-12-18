export type AcademicEntity =
  | "schedule"
  | "assignments"
  | "chores"
  | "uniforms"
  | "books"
  | "collectedBooks"
  | "groupTasks";

export type FieldKind = "text" | "textarea" | "date" | "time" | "select";

export interface FieldOption {
  label: string;
  value: string;
}

export interface AcademicField {
  key: string;
  label: string;
  kind: FieldKind;
  required?: boolean;
  options?: FieldOption[];
  placeholder?: string;
}

export interface AcademicEntityConfig {
  key: AcademicEntity;
  title: string;
  description: string;
  table: string;
  fields: AcademicField[];
  searchFields: string[];
  summaryFields: string[];
  filterField?: string;
  filterOptions?: FieldOption[];
  orderBy: string;
  orderDirection: "ASC" | "DESC";
  emptyTitle: string;
  emptyDescription: string;
}

export const weekdays: FieldOption[] = [
  { label: "Senin", value: "1" },
  { label: "Selasa", value: "2" },
  { label: "Rabu", value: "3" },
  { label: "Kamis", value: "4" },
  { label: "Jumat", value: "5" },
  { label: "Sabtu", value: "6" },
];

const assignmentStatuses: FieldOption[] = [
  { label: "Belum dikerjakan", value: "not_started" },
  { label: "Sedang dikerjakan", value: "in_progress" },
  { label: "Selesai", value: "done" },
  { label: "Dikumpulkan", value: "submitted" },
];

const priorityOptions: FieldOption[] = [
  { label: "Rendah", value: "low" },
  { label: "Normal", value: "normal" },
  { label: "Tinggi", value: "high" },
];

const weekdaysForSchedule = [
  { key: "weekday", label: "Hari", kind: "select", required: true, options: weekdays },
] satisfies AcademicField[];

export const academicEntities: Record<AcademicEntity, AcademicEntityConfig> = {
  schedule: {
    key: "schedule",
    title: "Jadwal Pelajaran",
    description: "Atur jadwal Senin sampai Sabtu dan perlengkapan untuk setiap pelajaran.",
    table: "schedule_entries",
    fields: [
      ...weekdaysForSchedule,
      { key: "starts_at", label: "Mulai", kind: "time", required: true },
      { key: "ends_at", label: "Selesai", kind: "time", required: true },
      { key: "subject", label: "Mata pelajaran", kind: "text", required: true, placeholder: "Contoh: Matematika" },
      { key: "teacher", label: "Nama guru", kind: "text", placeholder: "Nama guru" },
      { key: "room", label: "Ruang kelas", kind: "text", placeholder: "Contoh: 8A" },
      { key: "supplies", label: "Buku dan perlengkapan", kind: "textarea", placeholder: "Satu item per baris" },
    ],
    searchFields: ["subject", "teacher", "room"],
    summaryFields: ["subject", "teacher", "room", "starts_at", "ends_at"],
    orderBy: "weekday, starts_at",
    orderDirection: "ASC",
    emptyTitle: "Jadwal masih kosong",
    emptyDescription: "Tambahkan mata pelajaran agar jadwal dan agenda harianmu terhubung.",
  },
  assignments: {
    key: "assignments",
    title: "PR dan Tugas",
    description: "Catat tugas, tenggat, prioritas, dan progres pengerjaan.",
    table: "assignments",
    fields: [
      { key: "title", label: "Nama tugas", kind: "text", required: true },
      { key: "subject", label: "Mata pelajaran", kind: "text", required: true },
      { key: "description", label: "Catatan", kind: "textarea" },
      { key: "assigned_at", label: "Tanggal diberikan", kind: "date" },
      { key: "due_at", label: "Tenggat", kind: "date" },
      { key: "status", label: "Status", kind: "select", required: true, options: assignmentStatuses },
      { key: "priority", label: "Prioritas", kind: "select", required: true, options: priorityOptions },
    ],
    searchFields: ["title", "subject", "description"],
    summaryFields: ["subject", "due_at", "status", "priority", "description"],
    filterField: "status",
    filterOptions: assignmentStatuses,
    orderBy: "due_at",
    orderDirection: "ASC",
    emptyTitle: "Belum ada PR atau tugas",
    emptyDescription: "Tambahkan tugas sekolahmu agar tenggatnya mudah dipantau.",
  },
  chores: {
    key: "chores",
    title: "Jadwal Piket",
    description: "Atur kelompok, anggota, dan daftar tugas kebersihan kelas.",
    table: "chore_schedules",
    fields: [
      ...weekdaysForSchedule,
      { key: "team_name", label: "Nama kelompok", kind: "text", required: true },
      { key: "members", label: "Anggota kelompok", kind: "textarea", placeholder: "Satu nama per baris" },
      { key: "tasks", label: "Tugas kebersihan", kind: "textarea", placeholder: "Satu tugas per baris" },
      { key: "notes", label: "Catatan pelaksanaan", kind: "textarea" },
    ],
    searchFields: ["team_name", "members", "tasks", "notes"],
    summaryFields: ["team_name", "members", "tasks", "notes"],
    orderBy: "weekday",
    orderDirection: "ASC",
    emptyTitle: "Belum ada jadwal piket",
    emptyDescription: "Tambahkan kelompok dan pembagian tugas kebersihan kelas.",
  },
  uniforms: {
    key: "uniforms",
    title: "Jadwal Seragam",
    description: "Sesuaikan seragam dan atribut untuk setiap hari sekolah.",
    table: "uniform_schedules",
    fields: [
      ...weekdaysForSchedule,
      { key: "uniform", label: "Jenis seragam", kind: "text", required: true, placeholder: "Contoh: Batik sekolah" },
      { key: "attributes", label: "Atribut tambahan", kind: "textarea", placeholder: "Satu atribut per baris" },
      { key: "notes", label: "Catatan khusus", kind: "textarea" },
    ],
    searchFields: ["uniform", "attributes", "notes"],
    summaryFields: ["uniform", "attributes", "notes"],
    orderBy: "weekday",
    orderDirection: "ASC",
    emptyTitle: "Jadwal seragam belum diatur",
    emptyDescription: "Tentukan seragam untuk hari sekolahmu; jadwalnya bisa diubah kapan saja.",
  },
  books: {
    key: "books",
    title: "Buku yang Dibawa",
    description: "Daftar otomatis dari kebutuhan jadwal pelajaran, ditambah checklist yang bisa kamu kelola.",
    table: "bring_items",
    fields: [
      ...weekdaysForSchedule,
      { key: "subject", label: "Mata pelajaran", kind: "text", required: true },
      { key: "name", label: "Buku atau perlengkapan", kind: "text", required: true },
      {
        key: "category",
        label: "Kategori",
        kind: "select",
        required: true,
        options: [
          { label: "Buku paket", value: "textbook" },
          { label: "LKS", value: "worksheet" },
          { label: "Buku catatan", value: "notebook" },
          { label: "Alat tulis", value: "stationery" },
          { label: "Perlengkapan khusus", value: "other" },
        ],
      },
      {
        key: "status",
        label: "Persiapan",
        kind: "select",
        required: true,
        options: [
          { label: "Belum disiapkan", value: "needed" },
          { label: "Sudah disiapkan", value: "packed" },
        ],
      },
      { key: "notes", label: "Catatan", kind: "textarea" },
    ],
    searchFields: ["subject", "name", "notes"],
    summaryFields: ["subject", "name", "category", "status", "notes"],
    filterField: "status",
    filterOptions: [
      { label: "Belum disiapkan", value: "needed" },
      { label: "Sudah disiapkan", value: "packed" },
    ],
    orderBy: "weekday, subject",
    orderDirection: "ASC",
    emptyTitle: "Daftar bawaan masih kosong",
    emptyDescription: "Tambahkan kebutuhan buku di jadwal pelajaran atau catat perlengkapan secara manual.",
  },
  collectedBooks: {
    key: "collectedBooks",
    title: "Buku yang Dikumpulkan",
    description: "Pantau buku dan dokumen yang dikumpulkan kepada guru.",
    table: "collected_items",
    fields: [
      { key: "name", label: "Nama buku atau dokumen", kind: "text", required: true },
      { key: "subject", label: "Mata pelajaran", kind: "text", required: true },
      { key: "teacher", label: "Nama guru", kind: "text" },
      { key: "due_at", label: "Tanggal pengumpulan", kind: "date" },
      {
        key: "status",
        label: "Status",
        kind: "select",
        required: true,
        options: [
          { label: "Belum dikumpulkan", value: "pending" },
          { label: "Sudah dikumpulkan", value: "submitted" },
          { label: "Dikembalikan", value: "returned" },
        ],
      },
      { key: "notes", label: "Catatan", kind: "textarea" },
    ],
    searchFields: ["name", "subject", "teacher", "notes"],
    summaryFields: ["subject", "teacher", "due_at", "status", "notes"],
    filterField: "status",
    filterOptions: [
      { label: "Belum dikumpulkan", value: "pending" },
      { label: "Sudah dikumpulkan", value: "submitted" },
      { label: "Dikembalikan", value: "returned" },
    ],
    orderBy: "due_at",
    orderDirection: "ASC",
    emptyTitle: "Belum ada buku yang dicatat",
    emptyDescription: "Catat buku atau dokumen yang perlu dikumpulkan dan pantau statusnya.",
  },
  groupTasks: {
    key: "groupTasks",
    title: "Tugas Kelompok",
    description: "Catat anggota, pembagian tanggung jawab, tenggat, dan progres kelompok.",
    table: "group_tasks",
    fields: [
      { key: "title", label: "Nama tugas kelompok", kind: "text", required: true },
      { key: "subject", label: "Mata pelajaran", kind: "text", required: true },
      { key: "team_name", label: "Nama kelompok", kind: "text", required: true },
      { key: "members", label: "Daftar anggota", kind: "textarea", placeholder: "Satu nama per baris" },
      { key: "responsibilities", label: "Pembagian tanggung jawab", kind: "textarea", placeholder: "Satu tanggung jawab per baris" },
      { key: "due_at", label: "Tenggat", kind: "date" },
      { key: "status", label: "Status", kind: "select", required: true, options: assignmentStatuses },
      { key: "notes", label: "Catatan diskusi", kind: "textarea" },
    ],
    searchFields: ["title", "subject", "team_name", "members", "responsibilities"],
    summaryFields: ["subject", "team_name", "due_at", "status", "members", "responsibilities", "notes"],
    filterField: "status",
    filterOptions: assignmentStatuses,
    orderBy: "due_at",
    orderDirection: "ASC",
    emptyTitle: "Belum ada tugas kelompok",
    emptyDescription: "Catat proyek kelompok dan bagi tanggung jawab setiap anggota.",
  },
};

export const pageToEntity: Record<string, AcademicEntity> = {
  "Jadwal Pelajaran": "schedule",
  "PR dan Tugas": "assignments",
  "Jadwal Piket": "chores",
  "Jadwal Seragam": "uniforms",
  "Buku yang Dibawa": "books",
  "Buku yang Dikumpulkan": "collectedBooks",
  "Tugas Kelompok": "groupTasks",
};

export const weekdayLabel = (value: string | number | null | undefined): string => {
  const day = weekdays.find((item) => item.value === String(value));
  return day?.label ?? "Hari belum dipilih";
};
