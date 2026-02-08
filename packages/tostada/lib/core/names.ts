/** Name derivation — CamelCase splitting and snake_case/module/human forms. */

export interface DerivedNames {
  snake: string;
  module: string;
  human: string;
}

/**
 * Derive snake_case, CamelCase, and Title Case from user input.
 *
 *   "SpaceInvaders" → { snake: "space_invaders", module: "SpaceInvaders", human: "Space Invaders" }
 *   "acme"          → { snake: "acme", module: "Acme", human: "Acme" }
 */
export function deriveNames(raw: string): DerivedNames {
  // Insert spaces at CamelCase boundaries
  let s = raw.replace(/([a-z])([A-Z])/g, '$1 $2');
  s = s.replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2');
  const words = s.split(/[\s_\-]+/).filter(Boolean);

  let snake = words.map((w) => w.toLowerCase()).join('_');
  snake = snake.replace(/[^a-z0-9_]/g, '');
  snake = snake.replace(/_+/g, '_').replace(/^_|_$/g, '');

  const module_ = snake
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join('');

  const human = snake
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');

  return { snake, module: module_, human };
}
