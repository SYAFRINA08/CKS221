// progress_tracker/localDb.js
// Saves attempt records in the browser (IndexedDB) so nothing is lost when Wi-Fi drops.

const LocalDb = (() => {
  const DB_NAME = "ppdk_progress";
  const DB_VERSION = 1;
  const STORE = "attempts";

  // Part 1: open (or create) the database
  function openDb() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      // Runs only the first time, when the database does not exist yet
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE)) {
          const store = db.createObjectStore(STORE, { keyPath: "attemptId" });
          store.createIndex("syncStatus", "syncStatus", { unique: false });
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  // Part 2: a small helper so every function below stays short
  async function run(mode, action) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const store = tx.objectStore(STORE);
      const request = action(store);

      tx.oncomplete = () => {
        db.close();
        resolve(request ? request.result : undefined);
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error);
      };
    });
  }

  // Part 3: the functions the rest of your code will use

  // Save one attempt. "put" means saving the same attemptId twice
  // just overwrites it, so there are never duplicates.
  function addAttempt(record) {
    return run("readwrite", (store) => store.put(record));
  }

  // Get every record that still needs to be sent to the server
  function getPending() {
    return run("readonly", (store) =>
      store.index("syncStatus").getAll("pending")
    );
  }

  // Get everything (handy for the test page)
  function getAll() {
    return run("readonly", (store) => store.getAll());
  }

  // After a successful sync, flip these records from pending to synced
  function markSynced(attemptIds) {
    return run("readwrite", (store) => {
      attemptIds.forEach((id) => {
        const getReq = store.get(id);
        getReq.onsuccess = () => {
          const record = getReq.result;
          if (record) {
            record.syncStatus = "synced";
            store.put(record);
          }
        };
      });
    });
  }

  return { addAttempt, getPending, getAll, markSynced };
})();
