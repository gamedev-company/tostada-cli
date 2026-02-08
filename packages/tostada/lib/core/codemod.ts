/** File renaming and text replacement — ported from init.sh / codemod.mjs. */

import {
  existsSync,
  readFileSync,
  readdirSync,
  renameSync,
  writeFileSync,
} from 'fs';
import { extname, join, relative } from 'path';

const EXTENSIONS = new Set([
  '.ex', '.exs', '.heex', '.eex',
  '.js', '.ts', '.json', '.md',
  '.sh', '.yml', '.yaml', '.toml',
  '.css', '.html', '.svelte',
]);

const SKIP_DIRS = new Set([
  '.git', '_build', 'deps', 'node_modules', 'priv/static', '.svelte-kit',
]);

const SKIP_FILES = new Set(['init.sh']);

/** Recursively walk a directory, yielding file paths. */
function* walkFiles(dir: string, root: string): Generator<string> {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    const rel = relative(root, full);

    if (SKIP_DIRS.has(entry.name) || rel.split('/').some((p) => SKIP_DIRS.has(p))) {
      continue;
    }

    if (entry.isDirectory()) {
      yield* walkFiles(full, root);
    } else if (entry.isFile()) {
      yield full;
    }
  }
}

/** Rename the five standard Phoenix server paths from oldName to newName. */
export function renameFiles(root: string, oldName: string, newName: string): void {
  const renames: [string, string][] = [
    [join(root, 'server/lib', oldName), join(root, 'server/lib', newName)],
    [join(root, 'server/lib', `${oldName}_web`), join(root, 'server/lib', `${newName}_web`)],
    [join(root, 'server/lib', `${oldName}.ex`), join(root, 'server/lib', `${newName}.ex`)],
    [join(root, 'server/lib', `${oldName}_web.ex`), join(root, 'server/lib', `${newName}_web.ex`)],
    [join(root, 'server/test', `${oldName}_web`), join(root, 'server/test', `${newName}_web`)],
  ];
  for (const [src, dst] of renames) {
    if (existsSync(src)) renameSync(src, dst);
  }
}

/**
 * Walk the project and replace old names with new ones.
 *
 * Replacement order matters (same as original init.sh):
 *   1. TostadaWeb  → {Module}Web
 *   2. Tostada     → {Module}
 *   3. :tostada    → :{appName}
 *   4. tostada     → {appName}
 *   5. example.com → {appHost}   (if provided)
 */
export function replaceText(
  root: string,
  appName: string,
  appModule: string,
  appHost = '',
): void {
  const webModule = `${appModule}Web`;

  const replacements: [string, string][] = [
    ['TostadaWeb', webModule],
    ['Tostada', appModule],
    [':tostada', `:${appName}`],
    ['tostada', appName],
  ];
  if (appHost) replacements.push(['example.com', appHost]);

  for (const filePath of walkFiles(root, root)) {
    const name = filePath.split('/').pop()!;
    if (SKIP_FILES.has(name)) continue;
    if (!EXTENSIONS.has(extname(filePath))) continue;

    let data: string;
    try {
      data = readFileSync(filePath, 'utf8');
    } catch {
      continue;
    }

    let updated = data;
    for (const [old, replacement] of replacements) {
      updated = updated.replaceAll(old, replacement);
    }

    if (updated !== data) {
      writeFileSync(filePath, updated);
    }
  }
}
