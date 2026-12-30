// Library: the hook (hook/saved-audio/store-client.js) and the storage worker
// (store-worker/store-requests.js, port-server.js). Which of the storage
// worker's requests are treated apart; one list for both sides.

/** Their last argument is a progress callback: sent as { progress } messages. */
export const WITH_PROGRESS = new Set(['importSaved', 'compressVod', 'compressVods']);
/** Big files, compression: the hook waits for them with no time limit. */
export const LONG = new Set(['exportSaved', 'readBackupHeader', ...WITH_PROGRESS]);
/** They set the worker up: asked again of the new one when it had to be restarted. */
export const SETUP = new Set(['setAacEncoder', 'devSetup', 'devHidden']);
/**
 * They change saved audio: the page tells the extension, so the menu's copy
 * of the saved list can be refreshed.
 */
export const CHANGES = new Set([
  'putRecord',
  'deleteSavedSegments',
  'deleteSavedVods',
  'updateVodInfo',
  'noteHeard',
  'dropHeard',
  'expireSaved',
  'makeRoom',
  'saveRecord',
  'addRecords',
  'importSaved',
  'compressVod',
  'compressVods',
]);
