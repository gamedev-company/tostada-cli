/** Subprocess runner — used to hand control to external scaffolders. */

import { spawn } from 'child_process';
import { existsSync } from 'fs';
import { join } from 'path';

export interface ExecOptions {
  /** Working directory for the child process. */
  cwd: string;
  /** Extra env vars merged into process.env. */
  env?: Record<string, string>;
}

/**
 * Run a command with full stdio inheritance so interactive scaffolders
 * (e.g. `npx sv create`, `npx shadcn init`) own the user's terminal.
 *
 * Resolves on exit code 0; throws on any other code or on spawn failure.
 * Callers are responsible for stopping any active clack spinner before
 * calling this — clack's renderer fights for the TTY otherwise.
 */
export async function exec(
  command: string,
  args: string[],
  opts: ExecOptions,
): Promise<void> {
  if (!existsSync(opts.cwd)) {
    throw new Error(`exec: cwd does not exist: ${opts.cwd}`);
  }

  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: opts.cwd,
      stdio: 'inherit',
      env: { ...process.env, ...(opts.env ?? {}) },
      // Resolves PATH for npx etc on POSIX shells
      shell: false,
    });

    child.on('error', (err) => {
      reject(new Error(`exec failed to spawn ${command}: ${err.message}`));
    });

    child.on('close', (code, signal) => {
      if (signal) {
        reject(new Error(`exec ${command} killed by signal ${signal}`));
      } else if (code === 0) {
        resolve();
      } else {
        reject(new Error(`exec ${command} exited with code ${code}`));
      }
    });
  });
}

/**
 * Resolve a working directory for a scaffold command relative to the project root.
 * Returns the project root if no relative path is supplied.
 */
export function resolveCwd(projectRoot: string, relative?: string): string {
  return relative ? join(projectRoot, relative) : projectRoot;
}
