(() => {
  const image = document.getElementById("aboutPageHeroImage");
  if (!image) return;
  let objectUrl;
  async function load() {
    try {
      const db = await new Promise((resolve, reject) => { const req = indexedDB.open("clothyfit-preview", 1); req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains("hero")) req.result.createObjectStore("hero", { keyPath: "id" }); }; req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error); });
      const record = await new Promise((resolve, reject) => { const req = db.transaction("hero", "readonly").objectStore("hero").get("about-0"); req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error); });
      if (record) { if (objectUrl) URL.revokeObjectURL(objectUrl); objectUrl = URL.createObjectURL(record.blob); image.src = objectUrl; }
    } catch (_) {}
  }
  load();
})();
