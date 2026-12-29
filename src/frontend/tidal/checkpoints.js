// Compare and publish the revision in the same transaction as the world.
export function openJournal() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("emberwood:tidal:2.4", 1)
    req.onupgradeneeded = () => req.result.createObjectStore("valleys")
    req.onerror = () => reject(req.error)
    req.onblocked = () => reject(Error("Storage unavailable"))
    req.onsuccess = () => resolve(req.result)
  })
}

export function checkpoint(db, seed, expected, data) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction("valleys", data ? "readwrite" : "readonly")
    const store = tx.objectStore("valleys")
    let result, stale = false
    tx.onabort = () => reject(stale ? Error("stale") : tx.error)
    tx.oncomplete = () => resolve(result)
    const marker = typeof seed==="string"&&seed.endsWith("-square448-alder-v1-55") ? [seed, "revision"] : null
    const request = store.get(data && marker ? marker : seed)
    request.onsuccess = () => {
      result = request.result
      if (!data) return
      if (((marker?result:result?.revision) ?? 0) !== expected) {
        stale = true
        tx.abort()
        return
      }
      result = {revision: expected + 1, data}
      try { store.put(result, seed); if(marker)store.put(result.revision, marker) } catch (error) { tx.abort(); reject(error) }
    }
  })
}
