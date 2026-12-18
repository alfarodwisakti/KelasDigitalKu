import { spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const source = resolve(root, "vendor", "wordcraft-0.21.0", "apps", "wordcraft-web");
const result = spawnSync(
  "trunk",
  ["build", "--release", "--dist", "../../../../public/wordcraft"],
  { cwd: source, stdio: "inherit", shell: process.platform === "win32" },
);

if (result.error) {
  console.error("WordCraft 0.21.0 belum dibangun. Pasang Rust 1.95+, target wasm32-unknown-unknown, dan Trunk, lalu jalankan npm run build:wordcraft.");
  console.error(result.error.message);
  process.exit(1);
}

if (result.status !== 0) {
  process.exit(result.status ?? 1);
}
