import threlte from './threlte.ts';
import modelPipeline from './model-pipeline.ts';
import docker from './docker.ts';
import type { Addon } from './_engine/common.ts';

/** All available addons, in application order. */
export const addonRegistry: Addon[] = [threlte, modelPipeline, docker];
