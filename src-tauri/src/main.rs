fn main() {
    tauri::Builder::default()
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations(
                    "sqlite:kelasdigitalku.db",
                    vec![
                        tauri_plugin_sql::Migration {
                            version: 1,
                            description: "Create local academic foundation",
                            sql: include_str!("../migrations/001_init.sql"),
                            kind: tauri_plugin_sql::MigrationKind::Up,
                        },
                        tauri_plugin_sql::Migration {
                            version: 2,
                            description: "Add local academic workflows",
                            sql: include_str!("../migrations/002_academic_workflows.sql"),
                            kind: tauri_plugin_sql::MigrationKind::Up,
                        },
                        tauri_plugin_sql::Migration {
                            version: 3,
                            description: "Add CatatanKu document library",
                            sql: include_str!("../migrations/003_catatanku_documents.sql"),
                            kind: tauri_plugin_sql::MigrationKind::Up,
                        },
                    ],
                )
                .build(),
        )
        .plugin(tauri_plugin_fs::init())
        .run(tauri::generate_context!())
        .expect("Gagal menjalankan KelasDigitalku");
}
