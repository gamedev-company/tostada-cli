import { defineVariant } from './_engine/common.ts';

export default defineVariant({
  id: 'react-shadcn',
  name: 'React + shadcn/ui',
  description: 'Vite + React + Tailwind + shadcn/ui component library',
  template_dir: 'react-shadcn',
  // components.json ships in the template, so shadcn add can run directly
  // without an interactive init step.
  scaffold: {
    commands: [
      {
        cmd: 'npx',
        args: ['shadcn@latest', 'add', '--yes', 'button', 'card', 'input', 'form', 'dialog'],
        cwd: 'client',
      },
    ],
  },
  allowed_addons: ['docker'],
  default_addons: [],
  check_command: { cmd: 'npm', args: ['run', 'check'] },
});
