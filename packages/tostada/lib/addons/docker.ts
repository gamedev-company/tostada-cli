import { defineAddon } from './_engine/common.ts';

export default defineAddon({
  id: 'docker',
  name: 'Docker',
  description: 'Dockerfile + docker-compose for containerized dev/deploy',
  default: false,
  depends_on: [],
  when_enabled: {
    file_copy: [
      { source: 'Dockerfile', dest: 'Dockerfile' },
      { source: 'docker-compose.yml', dest: 'docker-compose.yml' },
      { source: '.dockerignore', dest: '.dockerignore' },
    ],
  },
  when_disabled: {},
});
