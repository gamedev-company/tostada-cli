/** Public barrel export. */

export { deriveNames } from './core/names.ts';
export { renameFiles, replaceText } from './core/codemod.ts';
export { fetchTemplate } from './core/template.ts';
export { defineAddon } from './addons/_engine/common.ts';
export { applyAddons, resolveDependencies } from './addons/_engine/add.ts';
export { addonRegistry } from './addons/index.ts';

export type { DerivedNames } from './core/names.ts';
export type { Addon, AddonActions } from './addons/_engine/common.ts';
export type { TemplateVars } from './addons/_engine/operations.ts';
