import Dexie, { type Table } from "dexie";
import { academicEntities, type AcademicEntity } from "./academic-data";

export interface DashboardSummary {
  unfinishedAssignments: number;
  dueSoon: number;
  groupProjects: number;
  todayLessons: number;
}

export interface AssignmentPreview {
  id: number;
  title: string;
  subject: string;
  due_at: string | null;
  status: string;
  priority: string;
}

export interface LessonRow {
  id: number;
  starts_at: string;
  ends_at: string;
  subject: string;
  teacher: string;
  room: string;
}

export interface AcademicRecord {
  id: number;
  is_suggested?: boolean;
  [key: string]: boolean | number | string | null | undefined;
}

type StoredRecord = Record<string, string | number | boolean | null | undefined> & {
  id?: number;
  updated_at?: string;
};

class KelasDigitalKuDB extends Dexie {
  schedule_entries!: Table<StoredRecord, number>;
  assignments!: Table<StoredRecord, number>;
  chore_schedules!: Table<StoredRecord, number>;
  uniform_schedules!: Table<StoredRecord, number>;
  bring_items!: Table<StoredRecord, number>;
  collected_items!: Table<StoredRecord, number>;
  group_tasks!: Table<StoredRecord, number>;

  constructor() {
    super("kelasdigitalku_academic");
    this.version(1).stores({
      schedule_entries: "++id, weekday, starts_at, subject, updated_at",
      assignments: "++id, status, due_at, priority, updated_at",
      chore_schedules: "++id, weekday, updated_at",
      uniform_schedules: "++id, weekday, updated_at",
      bring_items: "++id, weekday, status, subject, updated_at",
      collected_items: "++id, status, due_at, updated_at",
      group_tasks: "++id, status, due_at, updated_at",
    });
  }
}

export const academicDb = new KelasDigitalKuDB();

function getEntityTable(entity: AcademicEntity): Table<StoredRecord, number> {
  const tableName = academicEntities[entity].table;
  return academicDb.table<StoredRecord, number>(tableName);
}

function compareValues(a: unknown, b: unknown): number {
  const aEmpty = a === null || a === undefined || a === "";
  const bEmpty = b === null || b === undefined || b === "";
  if (aEmpty && bEmpty) return 0;
  if (aEmpty) return 1;
  if (bEmpty) return -1;
  const aNum = Number(a);
  const bNum = Number(b);
  if (!Number.isNaN(aNum) && !Number.isNaN(bNum) && String(a).trim() !== "" && String(b).trim() !== "") {
    return aNum - bNum;
  }
  return String(a).localeCompare(String(b), "id-ID");
}

function sortRecords(records: AcademicRecord[], orderBy: string, direction: "ASC" | "DESC"): AcademicRecord[] {
  const fields = orderBy.split(",").map((part) => part.trim()).filter(Boolean);
  const factor = direction === "DESC" ? -1 : 1;
  return [...records].sort((a, b) => {
    for (const field of fields) {
      const diff = compareValues(a[field], b[field]);
      if (diff !== 0) return diff * factor;
    }
    return (Number(a.id) - Number(b.id)) * factor;
  });
}

export async function loadAcademicRecords(
  entity: AcademicEntity,
  search: string,
  filter: string,
): Promise<AcademicRecord[]> {
  const config = academicEntities[entity];
  const allRows = (await getEntityTable(entity).toArray()) as AcademicRecord[];
  const query = search.trim().toLocaleLowerCase("id-ID");

  const filtered = allRows.filter((record) => {
    if (query) {
      const matchesSearch = config.searchFields.some((field) =>
        String(record[field] ?? "").toLocaleLowerCase("id-ID").includes(query),
      );
      if (!matchesSearch) return false;
    }
    if (filter && config.filterField && String(record[config.filterField] ?? "") !== filter) {
      return false;
    }
    return true;
  });

  const records = sortRecords(filtered, config.orderBy, config.orderDirection);
  if (entity !== "books") return records;

  const scheduleEntries = (await academicDb.schedule_entries.toArray()) as Array<{
    id: number;
    weekday: number | string;
    subject: string;
    supplies?: string;
  }>;

  const existing = new Set(
    records.map(
      (record) =>
        `${String(record.subject ?? "").toLocaleLowerCase("id-ID")}\u0000${String(record.name ?? "").toLocaleLowerCase("id-ID")}`,
    ),
  );

  const suggested: AcademicRecord[] = scheduleEntries
    .filter((entry) => {
      const text = String(entry.supplies ?? "").trim();
      return text !== "" && text !== "[]";
    })
    .flatMap((entry): AcademicRecord[] => {
      const rawSupplies = String(entry.supplies ?? "");
      let items: string[];
      try {
        const parsed: unknown = JSON.parse(rawSupplies);
        items = Array.isArray(parsed)
          ? parsed.filter((item): item is string => typeof item === "string")
          : rawSupplies.split(/\r?\n/);
      } catch {
        items = rawSupplies.split(/\r?\n/);
      }
      return items
        .map((item) => item.trim())
        .filter((name) => {
          const key = `${String(entry.subject ?? "").toLocaleLowerCase("id-ID")}\u0000${name.toLocaleLowerCase("id-ID")}`;
          if (!name || existing.has(key)) return false;
          existing.add(key);
          return true;
        })
        .map((name, index) => ({
          id: -(Number(entry.id) * 1000 + index + 1),
          weekday: Number(entry.weekday),
          subject: entry.subject,
          name,
          category: "other",
          status: "needed",
          notes: "Diambil otomatis dari jadwal pelajaran. Tambahkan buku ini secara manual untuk mengelola checklist.",
          is_suggested: true,
        }));
    });

  const matchingSuggestions = suggested.filter((record) => {
    const searchMatches =
      !query ||
      academicEntities.books.searchFields.some((field) =>
        String(record[field] ?? "").toLocaleLowerCase("id-ID").includes(query),
      );
    const filterMatches = !filter || record.status === filter;
    return searchMatches && filterMatches;
  });

  return [...records, ...matchingSuggestions].sort((a, b) => {
    const day = Number(a.weekday ?? 0) - Number(b.weekday ?? 0);
    return day || String(a.subject ?? "").localeCompare(String(b.subject ?? ""), "id-ID");
  });
}

export async function saveAcademicRecord(
  entity: AcademicEntity,
  values: Record<string, string>,
  id?: number,
): Promise<void> {
  const config = academicEntities[entity];
  const table = getEntityTable(entity);
  const payload: StoredRecord = {
    updated_at: new Date().toISOString(),
  };

  for (const field of config.fields) {
    const raw = values[field.key] ?? "";
    if (raw.trim() === "" && field.kind === "date") {
      payload[field.key] = null;
    } else if (field.key === "weekday") {
      payload[field.key] = Number(raw);
    } else {
      payload[field.key] = raw;
    }
  }

  if (id === undefined) {
    await table.add(payload);
    return;
  }

  await table.update(id, payload);
}

export async function deleteAcademicRecord(entity: AcademicEntity, id: number): Promise<void> {
  await getEntityTable(entity).delete(id);
}

export async function loadDashboardSummary(): Promise<DashboardSummary> {
  const today = new Date();
  const todayKey = formatDate(today);
  const soon = new Date(today);
  soon.setDate(soon.getDate() + 3);
  const soonKey = formatDate(soon);
  const weekday = today.getDay() === 0 ? 7 : today.getDay();

  const [assignments, groupTasks, scheduleEntries] = await Promise.all([
    academicDb.assignments.toArray(),
    academicDb.group_tasks.toArray(),
    academicDb.schedule_entries.toArray(),
  ]);

  const activeAssignments = assignments.filter(
    (item) => item.status === "not_started" || item.status === "in_progress",
  );
  const dueSoon = activeAssignments.filter((item) => {
    const due = typeof item.due_at === "string" ? item.due_at : "";
    return due !== "" && due >= todayKey && due <= soonKey;
  }).length;
  const groupProjects = groupTasks.filter(
    (item) => item.status === "not_started" || item.status === "in_progress",
  ).length;
  const todayLessons = scheduleEntries.filter((item) => Number(item.weekday) === weekday).length;

  return {
    unfinishedAssignments: activeAssignments.length,
    dueSoon,
    groupProjects,
    todayLessons,
  };
}

export async function loadTodayLessons(): Promise<LessonRow[]> {
  const weekday = new Date().getDay() === 0 ? 7 : new Date().getDay();
  const entries = await academicDb.schedule_entries.toArray();
  return entries
    .filter((item) => Number(item.weekday) === weekday)
    .sort((a, b) => String(a.starts_at ?? "").localeCompare(String(b.starts_at ?? "")))
    .map((item) => ({
      id: Number(item.id),
      starts_at: String(item.starts_at ?? ""),
      ends_at: String(item.ends_at ?? ""),
      subject: String(item.subject ?? ""),
      teacher: String(item.teacher ?? ""),
      room: String(item.room ?? ""),
    }));
}

export async function loadUpcomingAssignments(): Promise<AssignmentPreview[]> {
  const assignments = await academicDb.assignments.toArray();
  return assignments
    .filter((item) => item.status === "not_started" || item.status === "in_progress")
    .sort((a, b) => {
      const aDue = typeof a.due_at === "string" && a.due_at.trim() ? a.due_at : null;
      const bDue = typeof b.due_at === "string" && b.due_at.trim() ? b.due_at : null;
      if (aDue && bDue) return aDue.localeCompare(bDue);
      if (aDue) return -1;
      if (bDue) return 1;
      return Number(a.id) - Number(b.id);
    })
    .slice(0, 3)
    .map((item) => ({
      id: Number(item.id),
      title: String(item.title ?? ""),
      subject: String(item.subject ?? ""),
      due_at: typeof item.due_at === "string" && item.due_at.trim() ? item.due_at : null,
      status: String(item.status ?? "not_started"),
      priority: String(item.priority ?? "normal"),
    }));
}

export function formatDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
