import Database from "@tauri-apps/plugin-sql";
import { academicEntities, type AcademicEntity } from "./academic-data";

let databasePromise: Promise<Database> | undefined;

export function getDatabase(): Promise<Database> {
  databasePromise ??= Database.load("sqlite:kelasdigitalku.db").catch((error: unknown) => {
    databasePromise = undefined;
    console.error("Failed to open the local KelasDigitalku database.", error);
    throw new Error("Database lokal tidak dapat dibuka.", { cause: error });
  });
  return databasePromise;
}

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

interface CountRow {
  count: number;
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

export async function loadAcademicRecords(
  entity: AcademicEntity,
  search: string,
  filter: string,
): Promise<AcademicRecord[]> {
  const db = await getDatabase();
  const config = academicEntities[entity];
  const params: unknown[] = [];
  const conditions: string[] = [];

  if (search.trim()) {
    const searchValue = `%${search.trim()}%`;
    conditions.push(
      `(${config.searchFields.map((field) => {
        params.push(searchValue);
        return `"${field}" LIKE $${params.length}`;
      }).join(" OR ")})`,
    );
  }
  if (filter && config.filterField) {
    params.push(filter);
    conditions.push(`"${config.filterField}" = $${params.length}`);
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const direction = config.orderDirection;
  const query = `SELECT * FROM "${config.table}" ${where} ORDER BY ${config.orderBy} ${direction}, id ${direction}`;
  const records = await db.select<AcademicRecord[]>(query, params);
  if (entity !== "books") return records;

  const scheduleEntries = await db.select<Array<{
    id: number;
    weekday: number;
    subject: string;
    supplies: string;
  }>>(
    "SELECT id, weekday, subject, supplies FROM schedule_entries WHERE supplies IS NOT NULL AND trim(supplies) != '' AND trim(supplies) != '[]' ORDER BY weekday, subject",
  );
  const existing = new Set(
    records.map((record) => `${String(record.subject ?? "").toLocaleLowerCase("id-ID")}\u0000${String(record.name ?? "").toLocaleLowerCase("id-ID")}`),
  );
  const suggested: AcademicRecord[] = scheduleEntries.flatMap((entry): AcademicRecord[] => {
    let items: string[];
    try {
      const parsed: unknown = JSON.parse(entry.supplies);
      items = Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : entry.supplies.split(/\r?\n/);
    } catch {
      items = entry.supplies.split(/\r?\n/);
    }
    return items
      .map((item) => item.trim())
      .filter((name) => {
        const key = `${entry.subject.toLocaleLowerCase("id-ID")}\u0000${name.toLocaleLowerCase("id-ID")}`;
        if (!name || existing.has(key)) return false;
        existing.add(key);
        return true;
      })
      .map((name, index) => ({
        id: -(entry.id * 1000 + index + 1),
        weekday: entry.weekday,
        subject: entry.subject,
        name,
        category: "other",
        status: "needed",
        notes: "Diambil otomatis dari jadwal pelajaran. Tambahkan buku ini secara manual untuk mengelola checklist.",
        is_suggested: true,
      }));
  });
  const matchingSuggestions = suggested.filter((record) => {
    const searchMatches = !search.trim() || academicEntities.books.searchFields.some((field) =>
      String(record[field] ?? "").toLocaleLowerCase("id-ID").includes(search.trim().toLocaleLowerCase("id-ID")),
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
  const db = await getDatabase();
  const config = academicEntities[entity];
  const columns = config.fields.map((field) => field.key);
  const parameters = config.fields.map((field) => {
    const value = values[field.key] ?? "";
    return value.trim() === "" && field.kind === "date" ? null : value;
  });

  if (id === undefined) {
    const columnList = [...columns.map((column) => `"${column}"`), "updated_at"].join(", ");
    const placeholders = [...parameters.map((_, index) => `$${index + 1}`), "CURRENT_TIMESTAMP"].join(", ");
    await db.execute(
      `INSERT INTO "${config.table}" (${columnList}) VALUES (${placeholders})`,
      parameters,
    );
    return;
  }

  const assignments = columns.map((column, index) => `"${column}" = $${index + 1}`);
  const idParameter = parameters.length + 1;
  await db.execute(
    `UPDATE "${config.table}" SET ${assignments.join(", ")}, updated_at = CURRENT_TIMESTAMP WHERE id = $${idParameter}`,
    [...parameters, id],
  );
}

export async function deleteAcademicRecord(entity: AcademicEntity, id: number): Promise<void> {
  const db = await getDatabase();
  const { table } = academicEntities[entity];
  await db.execute(`DELETE FROM "${table}" WHERE id = $1`, [id]);
}

export async function loadDashboardSummary(): Promise<DashboardSummary> {
  const db = await getDatabase();
  const today = new Date();
  const todayKey = formatDate(today);
  const soon = new Date(today);
  soon.setDate(soon.getDate() + 3);
  const soonKey = formatDate(soon);
  const weekday = today.getDay() === 0 ? 7 : today.getDay();

  const [unfinished, dueSoon, projects, lessons] = await Promise.all([
    db.select<CountRow[]>(
      "SELECT COUNT(*) AS count FROM assignments WHERE status IN ('not_started', 'in_progress')",
    ),
    db.select<CountRow[]>(
      "SELECT COUNT(*) AS count FROM assignments WHERE status IN ('not_started', 'in_progress') AND due_at >= $1 AND due_at <= $2",
      [todayKey, soonKey],
    ),
    db.select<CountRow[]>(
      "SELECT COUNT(*) AS count FROM group_tasks WHERE status IN ('not_started', 'in_progress')",
    ),
    db.select<LessonRow[]>(
      "SELECT id, starts_at, ends_at, subject, teacher, room FROM schedule_entries WHERE weekday = $1 ORDER BY starts_at",
      [weekday],
    ),
  ]);

  return {
    unfinishedAssignments: unfinished[0]?.count ?? 0,
    dueSoon: dueSoon[0]?.count ?? 0,
    groupProjects: projects[0]?.count ?? 0,
    todayLessons: lessons.length,
  };
}

export async function loadTodayLessons(): Promise<LessonRow[]> {
  const db = await getDatabase();
  const weekday = new Date().getDay() === 0 ? 7 : new Date().getDay();
  return db.select<LessonRow[]>(
    "SELECT id, starts_at, ends_at, subject, teacher, room FROM schedule_entries WHERE weekday = $1 ORDER BY starts_at",
    [weekday],
  );
}

export async function loadUpcomingAssignments(): Promise<AssignmentPreview[]> {
  const db = await getDatabase();
  return db.select<AssignmentPreview[]>(
    "SELECT id, title, subject, due_at, status, priority FROM assignments WHERE status IN ('not_started', 'in_progress') ORDER BY CASE WHEN due_at IS NULL THEN 1 ELSE 0 END, due_at ASC LIMIT 3",
  );
}

export function formatDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
