/** Addon operations — ported from scripts/setup/index.mjs. */

import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'fs';
import { dirname, join } from 'path';
import type { FileCopyEntry, FileReplaceEntry } from './common.ts';

export interface TemplateVars {
  APP_NAME: string;
  APP_MODULE: string;
  APP_HUMAN: string;
  APP_HOST: string;
}

function substituteVars(content: string, vars: TemplateVars): string {
  let result = content;
  for (const [key, val] of Object.entries(vars)) {
    result = result.replaceAll(`{{${key}}}`, val);
  }
  return result;
}

export function npmRemove(root: string, packages: string[], section: string): void {
  const pkgPath = join(root, 'client', 'package.json');
  const data = JSON.parse(readFileSync(pkgPath, 'utf8'));
  let changed = false;
  for (const pkg of packages) {
    if (data[section]?.[pkg]) {
      delete data[section][pkg];
      changed = true;
    }
  }
  if (changed) {
    writeFileSync(pkgPath, JSON.stringify(data, null, 2) + '\n');
  }
}

export function npmAdd(root: string, packages: Record<string, string>, section: string): void {
  const pkgPath = join(root, 'client', 'package.json');
  const data = JSON.parse(readFileSync(pkgPath, 'utf8'));
  data[section] = data[section] || {};
  for (const [name, version] of Object.entries(packages)) {
    data[section][name] = version;
  }
  writeFileSync(pkgPath, JSON.stringify(data, null, 2) + '\n');
}

export function fileCopy(
  root: string,
  templateDir: string,
  entries: FileCopyEntry[],
  vars: TemplateVars,
): void {
  for (const entry of entries) {
    const src = join(templateDir, entry.source);
    const dst = join(root, entry.dest);
    if (existsSync(src)) {
      let content = readFileSync(src, 'utf8');
      content = substituteVars(content, vars);
      mkdirSync(dirname(dst), { recursive: true });
      writeFileSync(dst, content);
    }
  }
}

export function fileReplace(
  root: string,
  templateDir: string,
  entries: FileReplaceEntry[],
  vars: TemplateVars,
): void {
  for (const entry of entries) {
    const src = join(templateDir, entry.template);
    const dst = join(root, entry.target);
    if (existsSync(src)) {
      let content = readFileSync(src, 'utf8');
      content = substituteVars(content, vars);
      mkdirSync(dirname(dst), { recursive: true });
      writeFileSync(dst, content);
    }
  }
}

export function fileDelete(root: string, paths: string[]): void {
  for (const rel of paths) {
    const target = join(root, rel);
    if (existsSync(target)) {
      rmSync(target, { recursive: true });
    }
  }
}

/** Append the contents of one or more template files to the project's Makefile. */
export function makefileAppend(
  root: string,
  templateDir: string,
  sources: string[],
  vars: TemplateVars,
): void {
  const makefile = join(root, 'Makefile');
  if (!existsSync(makefile)) return;
  for (const source of sources) {
    const src = join(templateDir, source);
    if (!existsSync(src)) continue;
    let content = readFileSync(src, 'utf8');
    content = substituteVars(content, vars);
    appendFileSync(makefile, content);
  }
}

export function makefileRemoveTargets(root: string, targets: string[]): void {
  const makefile = join(root, 'Makefile');
  if (!existsSync(makefile)) return;

  let lines = readFileSync(makefile, 'utf8').split('\n');

  // Remove target lines and their tab-indented recipe lines
  const removeIndices = new Set<number>();
  for (const targetName of targets) {
    const re = new RegExp(`^${targetName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*:`);
    for (let i = 0; i < lines.length; i++) {
      if (re.test(lines[i])) {
        removeIndices.add(i);
        let j = i + 1;
        while (j < lines.length && lines[j].startsWith('\t')) {
          removeIndices.add(j);
          j++;
        }
      }
    }
  }

  if (removeIndices.size) {
    lines = lines.filter((_, i) => !removeIndices.has(i));
  }

  // Clean .PHONY declaration (may span multiple continuation lines)
  // Join the full .PHONY block, remove targets, then re-split
  let content = lines.join('\n');
  for (const t of targets) {
    content = content.replaceAll(` ${t}`, '');
  }
  // Clean up empty continuation lines (just whitespace + backslash)
  content = content.replace(/\\\n\s*\\\n/g, '\\\n');
  content = content.replace(/\\\n\s*\n/g, '\n');
  lines = content.split('\n');

  writeFileSync(makefile, lines.join('\n'));
}
