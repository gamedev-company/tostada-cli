/** Addon application engine — resolve dependencies and execute actions. */

import type { Addon, AddonActions } from './common.ts';
import type { TemplateVars } from './operations.ts';
import {
  fileCopy,
  fileDelete,
  fileReplace,
  makefileAppend,
  makefileRemoveTargets,
  npmAdd,
  npmRemove,
} from './operations.ts';

/**
 * Auto-disable addons whose dependencies are not met.
 * Returns a new Set of enabled addon IDs.
 */
export function resolveDependencies(addons: Addon[], selectedIds: Set<string>): Set<string> {
  const enabled = new Set(selectedIds);
  let changed = true;
  while (changed) {
    changed = false;
    for (const addon of addons) {
      if (enabled.has(addon.id)) {
        for (const dep of addon.depends_on) {
          if (!enabled.has(dep)) {
            enabled.delete(addon.id);
            changed = true;
            break;
          }
        }
      }
    }
  }
  return enabled;
}

/** Execute all actions for the selected set of addons. */
export function applyAddons(
  addons: Addon[],
  enabledIds: Set<string>,
  root: string,
  templateDir: string,
  vars: TemplateVars,
): void {
  for (const addon of addons) {
    const actions: AddonActions = enabledIds.has(addon.id)
      ? addon.when_enabled
      : addon.when_disabled;

    if (actions.npm_remove) {
      npmRemove(root, actions.npm_remove, 'dependencies');
    }
    if (actions.npm_dev_remove) {
      npmRemove(root, actions.npm_dev_remove, 'devDependencies');
    }
    if (actions.npm_add) {
      npmAdd(root, actions.npm_add, 'dependencies');
    }
    if (actions.npm_dev_add) {
      npmAdd(root, actions.npm_dev_add, 'devDependencies');
    }
    if (actions.file_copy) {
      fileCopy(root, templateDir, actions.file_copy, vars);
    }
    if (actions.file_replace) {
      fileReplace(root, templateDir, actions.file_replace, vars);
    }
    if (actions.file_delete) {
      fileDelete(root, actions.file_delete);
    }
    if (actions.makefile_append) {
      makefileAppend(root, templateDir, actions.makefile_append, vars);
    }
    if (actions.makefile_remove_targets) {
      makefileRemoveTargets(root, actions.makefile_remove_targets);
    }
  }
}
