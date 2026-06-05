/** Addon definition types and factory. */

export interface FileCopyEntry {
  source: string;
  dest: string;
}

export interface FileReplaceEntry {
  template: string;
  target: string;
}

export interface AddonActions {
  npm_remove?: string[];
  npm_dev_remove?: string[];
  npm_add?: Record<string, string>;
  npm_dev_add?: Record<string, string>;
  file_copy?: FileCopyEntry[];
  file_replace?: FileReplaceEntry[];
  file_delete?: string[];
  /** Template file paths (relative to templateDir) to append to the project's Makefile. */
  makefile_append?: string[];
  makefile_remove_targets?: string[];
  commands?: string[];
}

export interface Addon {
  id: string;
  name: string;
  description: string;
  default: boolean;
  depends_on: string[];
  when_enabled: AddonActions;
  when_disabled: AddonActions;
}

/** Type-safe addon definition factory. */
export function defineAddon(addon: Addon): Addon {
  return addon;
}
