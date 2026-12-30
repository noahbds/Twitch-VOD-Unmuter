// Storage worker: everything the hook can ask of the storage, through the
// worker's port (port-server.js).
import {
  addRecords,
  invalidateSavedTotal,
  deleteSavedSegments,
  deleteSavedVods,
  dropHeard,
  expireSaved,
  listSaved,
  loadHeard,
  loadRecord,
  loadSavedNums,
  makeRoom,
  noteHeard,
  noteVodCheck,
  putRecord,
  saveRecord,
  updateVodInfo,
} from './saved-db.js';
import { clearGone, goneAdd, goneGet } from './deleted-db.js';
import { exportSaved, importSaved, readBackupHeader } from './backup-db.js';
import { liveAdd, liveClean, liveGet, liveNums, liveOver, liveRemove, liveSort, liveSpace } from './live-db.js';
import { openDb } from './database.js';
import { compressVod, compressVods } from './compress-db.js';
import { setAacEncoder } from './aac/aac-wasm.js';

/** Whether the database opens here (false e.g. in a private window). */
const available = async () => !!(await openDb());

export const storeApi = {
  available,
  invalidateSavedTotal,
  loadSavedNums,
  loadRecord,
  putRecord,
  deleteSavedSegments,
  deleteSavedVods,
  updateVodInfo,
  loadHeard,
  noteHeard,
  dropHeard,
  noteVodCheck,
  listSaved,
  expireSaved,
  makeRoom,
  saveRecord,
  addRecords,
  goneAdd,
  goneGet,
  clearGone,
  exportSaved,
  importSaved,
  readBackupHeader,
  compressVod,
  compressVods,
  setAacEncoder,
  liveSpace,
  liveNums,
  liveAdd,
  liveGet,
  liveRemove,
  liveOver,
  liveSort,
  liveClean,
};
