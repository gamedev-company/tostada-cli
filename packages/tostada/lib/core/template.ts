/** Download and extract the tostada boilerplate from GitHub. */

import { createGunzip } from 'zlib';
import { existsSync, mkdirSync } from 'fs';
import { pipeline } from 'stream/promises';
import { extract } from 'tar-fs';

const DEFAULT_REPO = 'gamedev-company/tostada';

export interface FetchTemplateOptions {
  repo?: string;
  ref?: string;
  dest: string;
}

/**
 * Download the tostada boilerplate tarball from GitHub and extract it.
 * Strips the top-level directory (GitHub adds `owner-repo-sha/` prefix).
 */
export async function fetchTemplate(opts: FetchTemplateOptions): Promise<void> {
  const repo = opts.repo ?? DEFAULT_REPO;
  const ref = opts.ref ?? 'main';
  const url = `https://api.github.com/repos/${repo}/tarball/${ref}`;

  if (existsSync(opts.dest)) {
    throw new Error(`Directory already exists: ${opts.dest}`);
  }
  mkdirSync(opts.dest, { recursive: true });

  const res = await fetch(url, {
    headers: {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'tostada-cli',
    },
    redirect: 'follow',
  });

  if (!res.ok) {
    throw new Error(`Failed to fetch template: ${res.status} ${res.statusText}`);
  }
  if (!res.body) {
    throw new Error('Response body is empty');
  }

  const gunzip = createGunzip();
  const extractor = extract(opts.dest, {
    // Strip the top-level directory from each entry
    map(header) {
      const parts = header.name.split('/');
      parts.shift(); // remove "owner-repo-sha" prefix
      header.name = parts.join('/');
      return header;
    },
  });

  // Pipe: response → gunzip → tar extract
  await pipeline(
    // @ts-expect-error ReadableStream → NodeJS.ReadableStream bridge
    res.body,
    gunzip,
    extractor,
  );
}
