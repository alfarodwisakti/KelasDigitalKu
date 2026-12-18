import { useCallback, useEffect, useRef, useState } from "react";
import {
  Archive,
  Bell,
  BookMarked,
  BookOpen,
  CalendarDays,
  CheckSquare,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Download,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Menu,
  Search,
  Settings,
  Shirt,
  Users,
} from "lucide-react";
import AcademicModule from "./AcademicModule";
import CatatanKu from "./CatatanKu";
import { pageToEntity } from "./academic-data";
import {
  loadDashboardSummary,
  loadTodayLessons,
  loadUpcomingAssignments,
  type AssignmentPreview,
  type DashboardSummary,
  type LessonRow,
} from "./db";

const navigation = [
  { label: "Dashboard", icon: LayoutDashboard, group: "UTAMA" },
  { label: "Jadwal Pelajaran", icon: CalendarDays, group: "AKADEMIK" },
  { label: "PR dan Tugas", icon: CheckSquare, group: "AKADEMIK" },
  { label: "Jadwal Piket", icon: ClipboardCheck, group: "AKADEMIK" },
  { label: "Jadwal Seragam", icon: Shirt, group: "AKADEMIK" },
  { label: "Buku yang Dibawa", icon: BookOpen, group: "AKADEMIK" },
  { label: "Buku yang Dikumpulkan", icon: BookMarked, group: "AKADEMIK" },
  { label: "Tugas Kelompok", icon: Users, group: "AKADEMIK" },
  { label: "CatatanKu", icon: FileText, group: "PRODUKTIVITAS" },
  { label: "Kalender Akademik", icon: CalendarDays, group: "PRODUKTIVITAS" },
  { label: "Pengingat", icon: Bell, group: "LAINNYA" },
  { label: "Arsip", icon: Archive, group: "LAINNYA" },
  { label: "Pengaturan", icon: Settings, group: "LAINNYA" },
];

const emptySummary: DashboardSummary = {
  unfinishedAssignments: 0,
  dueSoon: 0,
  groupProjects: 0,
  todayLessons: 0,
};

function formatLongDate(date: Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

export default function App() {
  const [activePage, setActivePage] = useState("Dashboard");
  const leaveGuardRef = useRef<() => boolean>(() => true);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => window.matchMedia("(max-width: 760px)").matches);
  const [summary, setSummary] = useState<DashboardSummary>(emptySummary);
  const [lessons, setLessons] = useState<LessonRow[]>([]);
  const [upcomingAssignments, setUpcomingAssignments] = useState<AssignmentPreview[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [installPrompt, setInstallPrompt] = useState<(Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }) | null>(null);

  useEffect(() => {
    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> });
    };
    const onInstalled = () => setInstallPrompt(null);
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const triggerInstall = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === "accepted") setInstallPrompt(null);
  };

  useEffect(() => {
    if (activePage !== "Dashboard") return;
    let active = true;
    setIsLoading(true);
    setError(null);
    Promise.all([loadDashboardSummary(), loadTodayLessons(), loadUpcomingAssignments()])
      .then(([nextSummary, nextLessons, nextAssignments]) => {
        if (!active) return;
        setSummary(nextSummary);
        setLessons(nextLessons);
        setUpcomingAssignments(nextAssignments);
      })
      .catch((cause: unknown) => {
        if (!active) return;
        setError(cause instanceof Error ? cause.message : "Terjadi kesalahan saat membaca data lokal.");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [activePage, refreshVersion]);

  useEffect(() => {
    const breakpoint = window.matchMedia("(max-width: 760px)");
    const syncSidebar = (event: MediaQueryListEvent) => setSidebarCollapsed(event.matches);
    breakpoint.addEventListener("change", syncSidebar);
    return () => breakpoint.removeEventListener("change", syncSidebar);
  }, []);

  const openPage = (page: string) => {
    if (activePage === "CatatanKu" && page !== "CatatanKu" && !leaveGuardRef.current()) return;
    setActivePage(page);
    if (window.matchMedia("(max-width: 760px)").matches) setSidebarCollapsed(true);
  };

  const registerLeaveGuard = useCallback((guard: () => boolean) => {
    leaveGuardRef.current = guard;
  }, []);

  const date = new Date();
  const groups = [...new Set(navigation.map((item) => item.group))];
  const activeEntity = pageToEntity[activePage];

  return (
    <div className={`app-shell${sidebarCollapsed ? " sidebar-collapsed" : ""}`}>
      <aside className="sidebar">
        <div className="brand-row">
          <div className="brand-mark"><GraduationCap size={21} strokeWidth={2.2} /></div>
          {!sidebarCollapsed && (
            <div className="brand-copy">
              <span className="brand-name">KelasDigitalku</span>
              <span className="brand-caption">RUANG BELAJAR</span>
            </div>
          )}
          <button className="icon-button collapse-button" onClick={() => setSidebarCollapsed(!sidebarCollapsed)} aria-label={sidebarCollapsed ? "Perluas menu" : "Ciutkan menu"}>
            {sidebarCollapsed ? <ChevronRight size={17} /> : <ChevronLeft size={17} />}
          </button>
        </div>

        <div className="workspace-switch">
          <div className="workspace-avatar">S</div>
          {!sidebarCollapsed && <><span>Kelas Saya</span><ChevronDown size={15} className="workspace-chevron" /></>}
        </div>

        <nav className="navigation" aria-label="Navigasi utama">
          {groups.map((group) => (
            <div className="nav-group" key={group}>
              {!sidebarCollapsed && <div className="nav-group-label">{group}</div>}
              {navigation.filter((item) => item.group === group).map(({ label, icon: Icon }) => (
                <button
                  className={`nav-item${activePage === label ? " active" : ""}`}
                  key={label}
                  onClick={() => openPage(label)}
                  title={sidebarCollapsed ? label : undefined}
                  aria-current={activePage === label ? "page" : undefined}
                >
                  <Icon size={18} strokeWidth={1.8} />
                  {!sidebarCollapsed && <span>{label}</span>}
                </button>
              ))}
            </div>
          ))}
        </nav>

        {!sidebarCollapsed && (
          <div className="sidebar-footer">
            <div className="avatar">A</div>
            <div className="profile-copy"><strong>Ruang pribadiku</strong><span>Data tersimpan lokal</span></div>
            <button className="icon-button" aria-label="Pengaturan profil" onClick={() => setActivePage("Pengaturan")}><Settings size={17} /></button>
          </div>
        )}
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button className="icon-button mobile-menu" aria-label="Buka menu" onClick={() => setSidebarCollapsed(!sidebarCollapsed)}><Menu size={19} /></button>
            <div className="breadcrumb"><span>Ruang belajar</span><ChevronRight size={14} /><strong>{activePage}</strong></div>
          </div>
          <div className="topbar-actions">
            <label className="search-field">
              <Search size={16} />
              <input
                aria-label="Cari menu"
                placeholder="Cari menu, tekan Enter..."
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    const query = searchQuery.trim().toLocaleLowerCase("id-ID");
                    const match = query
                      ? navigation.find((item) => item.label.toLocaleLowerCase("id-ID").includes(query))
                      : undefined;
                    if (match) {
                      openPage(match.label);
                      setSearchQuery("");
                    }
                  }
                }}
              />
              <kbd>⌘ K</kbd>
            </label>
            {installPrompt && (
              <button className="primary-button" onClick={() => void triggerInstall()} title="Pasang sebagai aplikasi Windows / Web">
                <Download size={15} /> Install Aplikasi
              </button>
            )}
            <button className="icon-button notification-button" aria-label="Pengingat" onClick={() => openPage("Pengingat")}><Bell size={18} /><i /></button>
            <div className="top-avatar">A</div>
          </div>
        </header>

        <section className="content">
          {activePage === "Dashboard" ? (
            <Dashboard
              date={date}
              summary={summary}
              lessons={lessons}
              upcomingAssignments={upcomingAssignments}
              loading={isLoading}
              error={error}
              onOpenPage={openPage}
            />
          ) : activeEntity ? (
            <AcademicModule
              key={activeEntity}
              entity={activeEntity}
              onDataChanged={() => setRefreshVersion((version) => version + 1)}
              onBack={() => openPage("Dashboard")}
            />
          ) : activePage === "CatatanKu" ? (
            <CatatanKu onRegisterLeaveGuard={registerLeaveGuard} />
          ) : (
            <ModulePlaceholder page={activePage} onBack={() => openPage("Dashboard")} />
          )}
        </section>
      </main>
    </div>
  );
}

interface DashboardProps {
  date: Date;
  summary: DashboardSummary;
  lessons: LessonRow[];
  upcomingAssignments: AssignmentPreview[];
  loading: boolean;
  error: string | null;
  onOpenPage: (page: string) => void;
}

function Dashboard({ date, summary, lessons, upcomingAssignments, loading, error, onOpenPage }: DashboardProps) {
  return (
    <>
      <div className="welcome-row">
        <div>
          <div className="eyebrow">{formatLongDate(date)}</div>
          <h1>Selamat datang kembali <span className="wave">✦</span></h1>
          <p>Atur kegiatan sekolahmu, satu langkah kecil setiap hari.</p>
        </div>
        <div className="date-pill"><CalendarDays size={16} /> {new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" }).format(date)}</div>
      </div>

      {error && <div className="error-banner" role="alert">{error} Coba tutup lalu buka kembali aplikasi.</div>}

      <div className="summary-grid">
        <SummaryCard icon={<CheckSquare size={18} />} label="PR belum selesai" value={summary.unfinishedAssignments} detail="Perlu ditindaklanjuti" tone="yellow" loading={loading} error={Boolean(error)} />
        <SummaryCard icon={<Bell size={18} />} label="Mendekati tenggat" value={summary.dueSoon} detail="Dalam 3 hari ke depan" tone="peach" loading={loading} error={Boolean(error)} />
        <SummaryCard icon={<Users size={18} />} label="Tugas kelompok" value={summary.groupProjects} detail="Sedang berjalan" tone="lilac" loading={loading} error={Boolean(error)} />
        <SummaryCard icon={<CalendarDays size={18} />} label="Pelajaran hari ini" value={summary.todayLessons} detail="mata pelajaran" tone="green" loading={loading} error={Boolean(error)} />
      </div>

      <div className="dashboard-grid">
        <section className="panel agenda-panel">
          <div className="panel-heading">
            <div><h2>Agenda hari ini</h2><p>Ringkasan kegiatan dan pelajaranmu</p></div>
            <button className="text-button" onClick={() => onOpenPage("Jadwal Pelajaran")}>Lihat jadwal <ChevronRight size={15} /></button>
          </div>
          {loading ? <div className="quiet-state">Memuat agenda…</div> : error ? <div className="quiet-state">Agenda belum dapat dimuat.</div> : lessons.length === 0 ? (
            <div className="empty-agenda">
              <div className="empty-icon"><CalendarDays size={22} /></div>
              <strong>Belum ada jadwal untuk hari ini</strong>
              <span>Tambahkan jadwal pelajaran agar agendamu tampil di sini.</span>
              <button className="secondary-button" onClick={() => onOpenPage("Jadwal Pelajaran")}>Atur jadwal pelajaran</button>
            </div>
          ) : (
            <div className="lesson-list">
              {lessons.map((lesson, index) => (
                <div className="lesson-row" key={lesson.id}>
                  <div className={`lesson-time${index === 0 ? " current" : ""}`}><strong>{lesson.starts_at}</strong><span>{lesson.ends_at}</span></div>
                  <div className="lesson-line"><i /></div>
                  <div className="lesson-copy"><strong>{lesson.subject}</strong><span>{[lesson.teacher, lesson.room].filter(Boolean).join(" · ") || "Detail belum ditambahkan"}</span></div>
                </div>
              ))}
            </div>
          )}
          <div className="agenda-bottom">
            <div className="agenda-note"><span className="note-dot" /> Data agenda berasal dari jadwal lokalmu</div>
          </div>
        </section>

        <section className="panel prep-panel">
          <div className="prep-art"><div className="sun-disc" /><div className="book-art"><BookOpen size={29} /></div><div className="sparkle sparkle-one">✦</div><div className="sparkle sparkle-two">✧</div></div>
          <div className="prep-content">
            <div className="prep-label">PERSIAPAN BESOK</div>
            <h2>Siapkan harimu<br />lebih awal</h2>
            <p>Lihat rangkuman seragam, buku, dan tugas untuk esok hari.</p>
            <button className="dark-button" onClick={() => onOpenPage("Pengingat")}>Lihat persiapan <ChevronRight size={15} /></button>
          </div>
        </section>

        <section className="panel tasks-panel">
          <div className="panel-heading">
            <div><h2>PR dan tugas</h2><p>Yang perlu kamu selesaikan</p></div>
            <button className="text-button" onClick={() => onOpenPage("PR dan Tugas")}>Semua tugas <ChevronRight size={15} /></button>
          </div>
          {loading ? <div className="quiet-state">Memuat tugas…</div> : error ? (
            <div className="task-empty"><div className="task-check"><CheckSquare size={20} /></div><div><strong>Data tugas belum tersedia</strong><span>Periksa koneksi penyimpanan lokal.</span></div></div>
          ) : upcomingAssignments.length === 0 ? (
            <div className="task-empty"><div className="task-check"><CheckSquare size={20} /></div><div><strong>Belum ada tugas yang perlu dikerjakan</strong><span>Tugas yang belum selesai akan tampil di sini.</span></div></div>
          ) : (
            <div className="dashboard-task-list">
              {upcomingAssignments.map((assignment) => (
                <button className="dashboard-task" key={assignment.id} onClick={() => onOpenPage("PR dan Tugas")}>
                  <span className={`task-priority priority-${assignment.priority}`} />
                  <span className="dashboard-task-copy"><strong>{assignment.title}</strong><span>{assignment.subject}</span></span>
                  <span className="dashboard-task-due">{assignment.due_at ? new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short" }).format(new Date(`${assignment.due_at}T12:00:00`)) : "Tanpa tenggat"}</span>
                  <ChevronRight size={15} className="muted-chevron" />
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="panel quick-panel">
          <div className="panel-heading"><div><h2>Akses cepat</h2><p>Menu yang sering digunakan</p></div></div>
          <div className="quick-links">
            <QuickLink icon={<CalendarDays size={18} />} label="Jadwal pelajaran" tone="yellow" onClick={() => onOpenPage("Jadwal Pelajaran")} />
            <QuickLink icon={<BookOpen size={18} />} label="Buku yang dibawa" tone="blue" onClick={() => onOpenPage("Buku yang Dibawa")} />
            <QuickLink icon={<FileText size={18} />} label="Buka CatatanKu" tone="pink" onClick={() => onOpenPage("CatatanKu")} />
          </div>
        </section>
      </div>

      <footer className="page-footer"><span>Ruang belajar yang lebih teratur, dimulai dari sini.</span><span className={`local-badge${error ? " storage-error" : ""}`}><i /> {error ? "Penyimpanan belum terhubung" : "Tersimpan di perangkat"}</span></footer>
    </>
  );
}

interface SummaryCardProps {
  icon: React.ReactNode;
  label: string;
  value: number;
  detail: string;
  tone: string;
  loading: boolean;
  error: boolean;
}

function SummaryCard({ icon, label, value, detail, tone, loading, error }: SummaryCardProps) {
  return (
    <article className="summary-card">
      <div className="summary-top"><div className={`summary-icon ${tone}`}>{icon}</div><span className="summary-more">•••</span></div>
      <div className="summary-value">{loading ? <span className="skeleton-value" /> : error ? "—" : value}</div>
      <div className="summary-label">{label}</div>
      <div className="summary-detail">{detail}</div>
    </article>
  );
}

interface QuickLinkProps {
  icon: React.ReactNode;
  label: string;
  tone: string;
  onClick: () => void;
}

function QuickLink({ icon, label, tone, onClick }: QuickLinkProps) {
  return <button className="quick-link" onClick={onClick}><span className={`quick-icon ${tone}`}>{icon}</span><strong>{label}</strong><ChevronRight size={16} /></button>;
}

interface ModulePlaceholderProps {
  page: string;
  onBack: () => void;
}

function ModulePlaceholder({ page, onBack }: ModulePlaceholderProps) {
  const item = navigation.find((entry) => entry.label === page);
  const Icon = item?.icon ?? FileText;
  return (
    <div className="module-placeholder">
      <div className="module-icon"><Icon size={25} /></div>
      <div className="eyebrow">RUANG BELAJAR · {item?.group ?? "LAINNYA"}</div>
      <h1>{page}</h1>
      <p>Modul ini termasuk tahap pengembangan berikutnya. Fondasi navigasi dan penyimpanan lokal sedang disiapkan terlebih dahulu.</p>
      <button className="secondary-button" onClick={onBack}><ChevronLeft size={16} /> Kembali ke Dashboard</button>
    </div>
  );
}
