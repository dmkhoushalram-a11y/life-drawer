/**
 * db.js - IndexedDB Manager for Life Drawer
 * Provides high-performance persistent client-side storage for files, journals, plans, and moods.
 */

export class LifeDrawerDB {
    constructor() {
        this.dbName = 'LifeDrawerDB';
        this.dbVersion = 1;
        this.db = null;
    }

    /**
     * Initializes the IndexedDB database and schema.
     */
    init() {
        return new Promise((resolve, reject) => {
            if (this.db) {
                resolve(this.db);
                return;
            }

            const request = indexedDB.open(this.dbName, this.dbVersion);

            request.onerror = (event) => {
                console.error("IndexedDB error:", event.target.error);
                reject(event.target.error);
            };

            request.onsuccess = (event) => {
                this.db = event.target.result;
                console.log("LifeDrawerDB successfully opened.");
                resolve(this.db);
            };

            request.onupgradeneeded = (event) => {
                const db = event.target.result;

                // 1. Vault storage for files (images, video, audio, PDFs)
                if (!db.objectStoreNames.contains('vault')) {
                    db.createObjectStore('vault', { keyPath: 'id', autoIncrement: true });
                }

                // 2. Journal logs
                if (!db.objectStoreNames.contains('journal')) {
                    db.createObjectStore('journal', { keyPath: 'id', autoIncrement: true });
                }

                // 3. Planner tasks & events
                if (!db.objectStoreNames.contains('planner')) {
                    db.createObjectStore('planner', { keyPath: 'id', autoIncrement: true });
                }

                // 4. Mood logs
                if (!db.objectStoreNames.contains('moods')) {
                    db.createObjectStore('moods', { keyPath: 'id', autoIncrement: true });
                }

                // 5. Settings store
                if (!db.objectStoreNames.contains('settings')) {
                    db.createObjectStore('settings', { keyPath: 'key' });
                }

                console.log("LifeDrawerDB schema upgrades applied.");
            };
        });
    }

    /**
     * Generic wrapper for read/write transactions.
     */
    getTransaction(storeName, mode = 'readonly') {
        const transaction = this.db.transaction([storeName], mode);
        const store = transaction.objectStore(storeName);
        return { transaction, store };
    }

    /* ==========================================
       VAULT OPERATIONS
       ========================================== */

    addFile(file) {
        return new Promise((resolve, reject) => {
            const { store } = this.getTransaction('vault', 'readwrite');
            const request = store.add({
                name: file.name,
                type: file.type,
                blob: file.blob, // Stores raw audio/image/video Blobs
                size: file.size,
                created_at: new Date().toISOString()
            });

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    getAllFiles() {
        return new Promise((resolve, reject) => {
            const { store } = this.getTransaction('vault', 'readonly');
            const request = store.getAll();

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    deleteFile(id) {
        return new Promise((resolve, reject) => {
            const { store } = this.getTransaction('vault', 'readwrite');
            const request = store.delete(Number(id));

            request.onsuccess = () => resolve();
            request.onerror = () => reject(request.error);
        });
    }

    /* ==========================================
       JOURNAL OPERATIONS
       ========================================== */

    addJournalEntry(entry) {
        return new Promise((resolve, reject) => {
            const { store } = this.getTransaction('journal', 'readwrite');
            const request = store.add({
                title: entry.title,
                content: entry.content,
                mood: entry.mood,
                sentiment: entry.sentiment || 'neutral',
                created_at: entry.created_at || new Date().toISOString()
            });

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    getAllJournalEntries() {
        return new Promise((resolve, reject) => {
            const { store } = this.getTransaction('journal', 'readonly');
            const request = store.getAll();

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    /* ==========================================
       PLANNER OPERATIONS
       ========================================== */

    addPlannerEvent(event) {
        return new Promise((resolve, reject) => {
            const { store } = this.getTransaction('planner', 'readwrite');
            const request = store.add({
                title: event.title,
                date: event.date,
                time: event.time || '',
                tag: event.tag || 'personal',
                completed: event.completed || false,
                created_at: new Date().toISOString()
            });

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    getAllPlannerEvents() {
        return new Promise((resolve, reject) => {
            const { store } = this.getTransaction('planner', 'readonly');
            const request = store.getAll();

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    updatePlannerEvent(id, updates) {
        return new Promise((resolve, reject) => {
            const { store } = this.getTransaction('planner', 'readwrite');
            
            // First get the item
            const getReq = store.get(Number(id));
            
            getReq.onsuccess = () => {
                const data = getReq.result;
                if (!data) {
                    reject(new Error("Event not found"));
                    return;
                }

                // Apply changes
                Object.assign(data, updates);

                const putReq = store.put(data);
                putReq.onsuccess = () => resolve(putReq.result);
                putReq.onerror = () => reject(putReq.error);
            };

            getReq.onerror = () => reject(getReq.error);
        });
    }

    deletePlannerEvent(id) {
        return new Promise((resolve, reject) => {
            const { store } = this.getTransaction('planner', 'readwrite');
            const request = store.delete(Number(id));

            request.onsuccess = () => resolve();
            request.onerror = () => reject(request.error);
        });
    }

    /* ==========================================
       MOOD TRACKING OPERATIONS
       ========================================== */

    addMoodLog(mood) {
        return new Promise((resolve, reject) => {
            const { store } = this.getTransaction('moods', 'readwrite');
            const request = store.add({
                mood: mood,
                timestamp: new Date().toISOString()
            });

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    getAllMoodLogs() {
        return new Promise((resolve, reject) => {
            const { store } = this.getTransaction('moods', 'readonly');
            const request = store.getAll();

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    /* ==========================================
       SETTINGS & MOCK SEED DATA
       ========================================== */
    getSetting(key) {
        return new Promise((resolve) => {
            const { store } = this.getTransaction('settings', 'readonly');
            const request = store.get(key);
            request.onsuccess = () => resolve(request.result ? request.result.value : null);
            request.onerror = () => resolve(null);
        });
    }

    saveSetting(key, value) {
        return new Promise((resolve) => {
            const { store } = this.getTransaction('settings', 'readwrite');
            const request = store.put({ key, value });
            request.onsuccess = () => resolve(true);
            request.onerror = () => resolve(false);
        });
    }
}
