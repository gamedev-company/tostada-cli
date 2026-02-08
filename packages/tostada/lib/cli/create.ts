/** `tostada create` command — interactive project scaffolding. */

import * as p from '@clack/prompts';
import { existsSync } from 'fs';
import { resolve } from 'path';
import { x } from 'tinyexec';

import { deriveNames } from '../core/names.ts';
import { renameFiles, replaceText } from '../core/codemod.ts';
import { fetchTemplate } from '../core/template.ts';
import { addonRegistry } from '../addons/index.ts';
import { applyAddons, resolveDependencies } from '../addons/_engine/add.ts';
import type { TemplateVars } from '../addons/_engine/operations.ts';

export interface CreateOptions {
  host?: string;
  addons?: string;
  install: boolean;  // commander: --no-install sets this to false
  verify: boolean;   // commander: --no-verify sets this to false
}

/**
 * Parse a comma-separated addon modifier string.
 *
 *   "-threlte,docker"  → start from defaults, remove threlte, add docker
 *   "+docker"          → add docker to defaults
 */
function parseAddonsMod(str: string): Set<string> {
  const defaults = new Set(
    addonRegistry.filter((a) => a.default).map((a) => a.id),
  );
  const enabled = new Set(defaults);
  for (let token of str.split(',')) {
    token = token.trim();
    if (!token) continue;
    if (token.startsWith('-')) enabled.delete(token.slice(1));
    else if (token.startsWith('+')) enabled.add(token.slice(1));
    else enabled.add(token);
  }
  return enabled;
}

function templateDir(): string {
  // In the bundle, bin.js sits in dist/ — templates is at ../templates relative to dist/
  return new URL('../templates', import.meta.url).pathname;
}

export async function create(projectName: string | undefined, opts: CreateOptions): Promise<void> {
  p.intro('tostada create');

  // ── Phase 1: Gather configuration ──────────────────────────────────
  let raw = projectName;
  if (!raw) {
    const result = await p.text({
      message: 'What would you like to name your project?',
      placeholder: 'SpaceInvaders',
      validate(value) {
        if (!/^[a-zA-Z]+$/.test(value)) {
          return 'Letters only (e.g. SpaceInvaders, acme). No spaces, digits, or symbols.';
        }
      },
    });
    if (p.isCancel(result)) {
      p.cancel('Aborted.');
      process.exit(0);
    }
    raw = result;
  }

  const names = deriveNames(raw);

  let host = opts.host;
  if (!host && !projectName) {
    // Only prompt for host in interactive mode
    const result = await p.text({
      message: 'Deployment hostname (Enter to skip):',
      placeholder: 'app.example.com',
    });
    if (p.isCancel(result)) {
      p.cancel('Aborted.');
      process.exit(0);
    }
    host = result || undefined;
  }

  let enabledAddons: Set<string>;
  if (opts.addons) {
    enabledAddons = parseAddonsMod(opts.addons);
  } else if (projectName) {
    // Non-interactive with no --addons flag: use defaults
    enabledAddons = new Set(addonRegistry.filter((a) => a.default).map((a) => a.id));
  } else {
    // Interactive addon selection
    const result = await p.multiselect({
      message: 'Select addons:',
      options: addonRegistry.map((a) => ({
        value: a.id,
        label: a.name,
        hint: a.description,
      })),
      initialValues: addonRegistry.filter((a) => a.default).map((a) => a.id),
    });
    if (p.isCancel(result)) {
      p.cancel('Aborted.');
      process.exit(0);
    }
    enabledAddons = new Set(result);
  }

  enabledAddons = resolveDependencies(addonRegistry, enabledAddons);

  // ── Confirmation ───────────────────────────────────────────────────
  if (!projectName) {
    const confirmed = await p.confirm({
      message: [
        `App name: ${names.snake}`,
        `Module:   ${names.module}`,
        `Display:  ${names.human}`,
        `Host:     ${host || '(default: example.com)'}`,
        `Addons:   ${[...enabledAddons].sort().join(', ') || '(none)'}`,
        '',
        'Proceed?',
      ].join('\n'),
    });
    if (p.isCancel(confirmed) || !confirmed) {
      p.cancel('Aborted.');
      process.exit(0);
    }
  }

  const dest = resolve(names.snake);

  // ── Phase 2: Download template ─────────────────────────────────────
  const s = p.spinner();
  s.start('Downloading boilerplate...');
  try {
    await fetchTemplate({ dest });
    s.stop('Template downloaded.');
  } catch (err) {
    s.stop('Download failed.');
    p.log.error((err as Error).message);
    process.exit(1);
  }

  // ── Phase 3: Codemod ───────────────────────────────────────────────
  s.start('Renaming project...');
  renameFiles(dest, 'tostada', names.snake);
  replaceText(dest, names.snake, names.module, host);
  s.stop('Project renamed.');

  // ── Phase 4: Apply addons ──────────────────────────────────────────
  s.start('Applying addons...');
  const vars: TemplateVars = {
    APP_NAME: names.snake,
    APP_MODULE: names.module,
    APP_HUMAN: names.human,
    APP_HOST: host || 'example.com',
  };
  applyAddons(addonRegistry, enabledAddons, dest, templateDir(), vars);
  s.stop('Addons applied.');

  // ── Phase 5: Install dependencies ──────────────────────────────────
  if (opts.install) {
    s.start('Installing Elixir dependencies...');
    await x('mix', ['deps.get'], { nodeOptions: { cwd: `${dest}/server` } });
    s.stop('Elixir deps installed.');

    s.start('Installing npm dependencies...');
    await x('npm', ['install'], { nodeOptions: { cwd: `${dest}/client` } });
    s.stop('npm deps installed.');
  }

  // ── Phase 6: Verify ────────────────────────────────────────────────
  if (opts.verify && opts.install) {
    s.start('Compiling Elixir...');
    try {
      await x('mix', ['compile', '--warnings-as-errors'], {
        nodeOptions: { cwd: `${dest}/server` },
      });
      s.stop('Elixir compilation OK.');
    } catch {
      s.stop('Elixir compilation had warnings (non-fatal).');
    }

    s.start('Running SvelteKit check...');
    try {
      await x('npm', ['run', 'check'], {
        nodeOptions: { cwd: `${dest}/client` },
      });
      s.stop('SvelteKit check OK.');
    } catch {
      s.stop('SvelteKit check had issues (non-fatal).');
    }
  }

  // ── Done ───────────────────────────────────────────────────────────
  p.outro(`Project ready! cd ${names.snake} && make dev`);
}
