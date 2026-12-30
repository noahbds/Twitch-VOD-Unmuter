// src/dev/collect/background/live-watch.js needs a browser's API to load.
globalThis.browser ||= {
  runtime: { onMessage: { addListener() {} }, getManifest: () => ({ version: '1' }) },
  storage: {
    local: { get: async (d) => d, set: async () => {} },
    session: { get: async (d) => d, set: async () => {} },
  },
};
export const { addLiveEvent } = await import('../../src/dev/collect/background/live-watch.js');
