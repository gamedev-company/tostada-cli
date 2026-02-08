/** `tostada add` command — stub for future addon management. */

import * as p from '@clack/prompts';

export async function add(addon: string | undefined): Promise<void> {
  p.intro('tostada add');
  p.log.warn('The `add` command is not yet implemented.');
  p.log.info(`Addon requested: ${addon ?? '(none)'}`);
  p.outro('Coming soon!');
}
