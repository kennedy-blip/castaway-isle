export const DATABASE_NAME = 'castaway_isle_db_v1';
export const DATABASE_VERSION = 1;
export const STORE_SCHEMA = Object.freeze({
  castaway_profile: { keyPath: 'id', autoIncrement: false },
  island_worlds: { keyPath: 'slot', autoIncrement: false },
  camp_builds: { keyPath: 'id', autoIncrement: false },
  journal_logs: { keyPath: 'id', autoIncrement: true },
  offline_sync_queue: { keyPath: 'id', autoIncrement: true }
});

export const STORE_NAMES = Object.freeze(Object.keys(STORE_SCHEMA));
