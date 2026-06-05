/** Variant definition types and factory. */

export interface ScaffoldCommand {
  /** Command to spawn (e.g. "npx"). */
  cmd: string;
  /** Argv list (e.g. ["sv@latest", "create", "client"]). */
  args: string[];
  /** Working directory relative to the project dest. */
  cwd?: string;
}

export interface VariantScaffold {
  /** Commands to run during scaffolding (e.g. `npx sv@latest create client`). */
  commands: ScaffoldCommand[];
  /**
   * Directory under templates/clients/<id>/ whose contents are copied into
   * the project's client/ directory *after* the scaffold commands run.
   * Used to layer Phoenix-wiring (vite proxy, socket.ts, etc.) on top of
   * an externally generated tree.
   */
  post_overlay_dir?: string;
  /**
   * Deps merged into client/package.json after the overlay applies. Use
   * for variants where the external scaffolder won't include something
   * the Phoenix overlay needs (e.g. @sveltejs/adapter-static, phoenix).
   */
  post_overlay_deps?: {
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
  };
}

export interface Variant {
  id: string;
  name: string;
  description: string;
  /** Default variant when --variant is omitted in non-interactive mode. */
  default?: boolean;
  /**
   * Directory under templates/clients/ whose contents are copied verbatim
   * into the project's client/ directory. Omit for variants that scaffold
   * via subprocess only.
   */
  template_dir?: string;
  /**
   * Optional subprocess-driven scaffolding step (e.g. `npx sv create`,
   * `npx shadcn init`). Runs after template_dir copy (if any) and before
   * codemod + addons.
   */
  scaffold?: VariantScaffold;
  /** Addon IDs that are offered to the user when this variant is selected. */
  allowed_addons: string[];
  /** Addon IDs that are pre-checked when this variant is selected. */
  default_addons: string[];
  /**
   * Command used by the verify step. Defaults to `npm run check` if omitted.
   * Set to `null` to skip verification entirely for this variant.
   */
  check_command?: { cmd: string; args: string[] } | null;
}

export function defineVariant(variant: Variant): Variant {
  return variant;
}
