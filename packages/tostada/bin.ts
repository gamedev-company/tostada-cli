/** CLI entry point — commander program with create + add commands. */

import { Command } from 'commander';
import { create } from './lib/cli/create.ts';
import { add } from './lib/cli/add.ts';

const program = new Command();

program
  .name('tostada')
  .description('Scaffold Phoenix + SvelteKit projects from the tostada boilerplate')
  .version('1.0.0');

program
  .command('create')
  .argument('[project-name]', 'project name (e.g. SpaceInvaders)')
  .option('--host <hostname>', 'deployment hostname')
  .option(
    '--variant <id>',
    'client variant (sveltekit, sveltekit-sv, sveltekit-threlte, react-shadcn)',
  )
  .option('--addons <modifiers>', 'addon modifiers (e.g. "-threlte,docker")')
  .option('--no-install', 'skip dependency installation')
  .option('--no-verify', 'skip compilation verification')
  .action(create);

program
  .command('add')
  .argument('[addon]', 'addon to add')
  .action(add);

program.parse();
