/** `tostada create` command — interactive project scaffolding. */

import * as p from '@clack/prompts';
import { resolve } from 'path';
import { x } from 'tinyexec';

import { deriveNames } from '../core/names.ts';
import { renameFiles, replaceText } from '../core/codemod.ts';
import { exec, resolveCwd } from '../core/exec.ts';
import {
  addonTemplateDir,
  applyClientOverlay,
  copyClientTemplate,
  fetchTemplate,
  stripBundledClient,
} from '../core/template.ts';
import { addonRegistry } from '../addons/index.ts';
import { applyAddons, resolveDependencies } from '../addons/_engine/add.ts';
import { npmAdd } from '../addons/_engine/operations.ts';
import type { TemplateVars } from '../addons/_engine/operations.ts';
import {
  defaultVariant,
  filterAddons,
  findVariant,
  variantRegistry,
} from '../variants/index.ts';
import type { Variant } from '../variants/index.ts';

export interface CreateOptions {
  host?: string;
  variant?: string;
  addons?: string;
  install: boolean;  // commander: --no-install sets this to false
  verify: boolean;   // commander: --no-verify sets this to false
}

/**
 * Parse a comma-separated addon modifier string against a variant's defaults.
 *
 *   "-threlte,docker"  → start from variant defaults, remove threlte, add docker
 *   "+docker"          → add docker to variant defaults
 *
 * Tokens referencing addons outside the variant's allowed set are silently
 * dropped — variants advertise which addons they support.
 */
function parseAddonsMod(str: string, variant: Variant): Set<string> {
  const enabled = new Set(variant.default_addons);
  for (let token of str.split(',')) {
    token = token.trim();
    if (!token) continue;
    if (token.startsWith('-')) enabled.delete(token.slice(1));
    else if (token.startsWith('+')) enabled.add(token.slice(1));
    else enabled.add(token);
  }
  const allowed = new Set(variant.allowed_addons);
  return new Set([...enabled].filter((id) => allowed.has(id)));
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

  // ── Variant selection ──────────────────────────────────────────────
  let variant: Variant;
  if (opts.variant) {
    const found = findVariant(opts.variant);
    if (!found) {
      p.cancel(
        `Unknown variant: ${opts.variant}. Available: ${variantRegistry.map((v) => v.id).join(', ')}`,
      );
      process.exit(1);
    }
    variant = found;
  } else if (projectName) {
    // Non-interactive: fall back to default variant for back-compat
    variant = defaultVariant();
  } else {
    const result = await p.select({
      message: 'Select client variant:',
      options: variantRegistry.map((v) => ({
        value: v.id,
        label: v.name,
        hint: v.description,
      })),
      initialValue: defaultVariant().id,
    });
    if (p.isCancel(result)) {
      p.cancel('Aborted.');
      process.exit(0);
    }
    const found = findVariant(result as string);
    if (!found) {
      p.cancel(`Unknown variant: ${result}`);
      process.exit(1);
    }
    variant = found;
  }

  const variantAddons = filterAddons(addonRegistry, variant);

  let enabledAddons: Set<string>;
  if (opts.addons) {
    enabledAddons = parseAddonsMod(opts.addons, variant);
  } else if (projectName) {
    // Non-interactive with no --addons flag: use variant defaults
    enabledAddons = new Set(variant.default_addons);
  } else if (variantAddons.length === 0) {
    enabledAddons = new Set();
  } else {
    // Interactive addon selection — only addons allowed by the variant
    const result = await p.multiselect({
      message: 'Select addons:',
      options: variantAddons.map((a) => ({
        value: a.id,
        label: a.name,
        hint: a.description,
      })),
      initialValues: variant.default_addons.filter((id) =>
        variantAddons.some((a) => a.id === id),
      ),
      required: false,
    });
    if (p.isCancel(result)) {
      p.cancel('Aborted.');
      process.exit(0);
    }
    enabledAddons = new Set(result as string[]);
  }

  enabledAddons = resolveDependencies(variantAddons, enabledAddons);

  // ── Confirmation ───────────────────────────────────────────────────
  if (!projectName) {
    const confirmed = await p.confirm({
      message: [
        `App name: ${names.snake}`,
        `Module:   ${names.module}`,
        `Display:  ${names.human}`,
        `Host:     ${host || '(default: example.com)'}`,
        `Variant:  ${variant.name}`,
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

  // ── Phase 2: Download template (server + shared scaffolding) ───────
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

  // Older tostada refs still ship client/ — strip it so variant overlay wins.
  stripBundledClient(dest);

  // ── Phase 2b: Scaffold the client ──────────────────────────────────
  // Copy + overlay steps run under a spinner; external scaffolders (sv create,
  // shadcn init) drive stdio interactively, so we hand the terminal over.
  if (variant.template_dir) {
    s.start(`Copying ${variant.name} template...`);
    try {
      copyClientTemplate(variant.template_dir, dest);
      s.stop('Client template copied.');
    } catch (err) {
      s.stop('Client template copy failed.');
      p.log.error((err as Error).message);
      process.exit(1);
    }
  }

  if (variant.scaffold?.commands?.length) {
    for (const cmd of variant.scaffold.commands) {
      p.log.step(`Running: ${cmd.cmd} ${cmd.args.join(' ')}`);
      try {
        await exec(cmd.cmd, cmd.args, { cwd: resolveCwd(dest, cmd.cwd) });
      } catch (err) {
        p.log.error((err as Error).message);
        process.exit(1);
      }
    }
  }

  if (variant.scaffold?.post_overlay_dir) {
    s.start('Applying Phoenix wiring overlay...');
    try {
      applyClientOverlay(variant.scaffold.post_overlay_dir, dest);
      s.stop('Overlay applied.');
    } catch (err) {
      s.stop('Overlay failed.');
      p.log.error((err as Error).message);
      process.exit(1);
    }
  }

  if (variant.scaffold?.post_overlay_deps) {
    const { dependencies, devDependencies } = variant.scaffold.post_overlay_deps;
    if (dependencies) npmAdd(dest, dependencies, 'dependencies');
    if (devDependencies) npmAdd(dest, devDependencies, 'devDependencies');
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
  applyAddons(variantAddons, enabledAddons, dest, addonTemplateDir(), vars);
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

    if (variant.check_command !== null) {
      const cmd = variant.check_command ?? { cmd: 'npm', args: ['run', 'check'] };
      s.start(`Running client check (${cmd.cmd} ${cmd.args.join(' ')})...`);
      try {
        await x(cmd.cmd, cmd.args, { nodeOptions: { cwd: `${dest}/client` } });
        s.stop('Client check OK.');
      } catch {
        s.stop('Client check had issues (non-fatal).');
      }
    }
  }

  // ── Done ───────────────────────────────────────────────────────────
  p.outro(`Project ready! cd ${names.snake} && make dev`);
}
