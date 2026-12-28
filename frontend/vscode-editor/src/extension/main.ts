import { Buffer } from 'buffer';

Object.assign(globalThis, { Buffer });

export { activate, deactivate } from 'calagopus-extension/extension.ts';
