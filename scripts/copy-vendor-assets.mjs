// Copies runtime assets of browser libraries into public/ so they load from this app
// (the CSP only allows self-hosted fonts, workers and wasm):
// - pdf.js CMaps, standard fonts, ICC profiles and wasm decoders -> public/pdfjs.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function copyDir(src, dest) {
  if (!existsSync(src)) {
    console.warn(`[vendor-assets] ${src} not found, skipping`);
    return;
  }
  rmSync(dest, { recursive: true, force: true });
  mkdirSync(dest, { recursive: true });
  for (const name of readdirSync(src)) {
    cpSync(join(src, name), join(dest, name), { recursive: true });
  }
}

for (const dir of ["cmaps", "standard_fonts", "iccs", "wasm"]) {
  copyDir(join(root, "node_modules/pdfjs-dist", dir), join(root, "public/pdfjs", dir));
}
console.log("[vendor-assets] copied pdf.js assets into public/");
