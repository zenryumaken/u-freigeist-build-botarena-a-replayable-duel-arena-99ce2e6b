// BOTARENA — entrypoint for the make.fun program harness (Node 22).
// The arena itself is static files under game/; this file only stages
// game/ + screenshots/ into the output directory and writes the dossier
// the judges read, using the kit's own buildDossier unchanged.
import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildDossier,
  DossierError,
  type DossierCaps,
} from "./vendor/makefun-game.ts";

// Resolve everything from this file's folder, never the caller's cwd.
const repoDir = dirname(fileURLToPath(import.meta.url));

// The platform names the artifact directory; /output is the fallback.
// A blank value counts as unset instead of staging into the cwd.
const outDir = process.env.MAKEFUN_OUTPUT_DIR?.trim() || "/output";

// Caps for this bounty: 160 KiB of source text in the dossier, up to four
// screenshots of 256 KiB, and the standing game-tree limits.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function stage(name: string, required: boolean): void {
  const from = join(repoDir, name);
  if (!existsSync(from)) {
    if (required) throw new Error(`missing ${name}/ beside main.ts`);
    return;
  }
  cpSync(from, join(outDir, name), { recursive: true });
}

function main(): void {
  // Create the output tree in place; never delete the output directory
  // itself, which may be a mount the platform owns.
  mkdirSync(outDir, { recursive: true });
  stage("game", true);
  stage("screenshots", false);
  const dossier = buildDossier(outDir, caps);
  const dossierPath = join(outDir, "dossier.json");
  writeFileSync(dossierPath, dossier);
  console.log(
    `BOTARENA dossier written to ${dossierPath} (${dossier.byteLength} bytes)`,
  );
}

try {
  main();
} catch (err) {
  if (err instanceof DossierError) {
    // A cap refusal is a packaging report, not a crash: print it cleanly.
    console.error(err.message);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
