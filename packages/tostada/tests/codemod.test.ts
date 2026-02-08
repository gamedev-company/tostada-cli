import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { join } from 'path';
import { renameFiles, replaceText } from '../lib/core/codemod.ts';

const TMP = join(import.meta.dirname, '__tmp_codemod');

function setup() {
  mkdirSync(join(TMP, 'server/lib/tostada'), { recursive: true });
  mkdirSync(join(TMP, 'server/lib/tostada_web'), { recursive: true });
  mkdirSync(join(TMP, 'server/test/tostada_web'), { recursive: true });
  writeFileSync(join(TMP, 'server/lib/tostada.ex'), 'defmodule Tostada do\nend\n');
  writeFileSync(join(TMP, 'server/lib/tostada_web.ex'), 'defmodule TostadaWeb do\nend\n');
  writeFileSync(join(TMP, 'server/lib/tostada/application.ex'), 'defmodule Tostada.Application do\nend\n');
  mkdirSync(join(TMP, 'client'), { recursive: true });
  writeFileSync(join(TMP, 'client/package.json'), '{ "name": "tostada" }');
}

function cleanup() {
  rmSync(TMP, { recursive: true, force: true });
}

describe('renameFiles', () => {
  beforeEach(setup);
  afterEach(cleanup);

  it('renames server directories and files', () => {
    renameFiles(TMP, 'tostada', 'acme');

    const read = (p: string) => readFileSync(join(TMP, p), 'utf8');
    expect(read('server/lib/acme.ex')).toContain('Tostada');
    expect(read('server/lib/acme_web.ex')).toContain('TostadaWeb');
  });
});

describe('replaceText', () => {
  beforeEach(setup);
  afterEach(cleanup);

  it('replaces module names in .ex files', () => {
    renameFiles(TMP, 'tostada', 'acme');
    replaceText(TMP, 'acme', 'Acme');

    const read = (p: string) => readFileSync(join(TMP, p), 'utf8');
    expect(read('server/lib/acme.ex')).toBe('defmodule Acme do\nend\n');
    expect(read('server/lib/acme_web.ex')).toBe('defmodule AcmeWeb do\nend\n');
    expect(read('server/lib/acme/application.ex')).toBe('defmodule Acme.Application do\nend\n');
  });

  it('replaces in JSON files', () => {
    renameFiles(TMP, 'tostada', 'acme');
    replaceText(TMP, 'acme', 'Acme');

    const pkg = readFileSync(join(TMP, 'client/package.json'), 'utf8');
    expect(pkg).toContain('"name": "acme"');
  });

  it('replaces hostname when provided', () => {
    writeFileSync(join(TMP, 'server/lib/tostada/config.exs'), 'host: "example.com"');
    renameFiles(TMP, 'tostada', 'acme');
    replaceText(TMP, 'acme', 'Acme', 'myapp.com');

    const cfg = readFileSync(join(TMP, 'server/lib/acme/config.exs'), 'utf8');
    expect(cfg).toContain('host: "myapp.com"');
  });
});
