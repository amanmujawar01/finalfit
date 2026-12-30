(() => {
  const defaults = { enabled: true, message: "Henley + waffle-knit fits are here.", buttonLabel: "SHOP NOW", buttonLink: "#collections" };
  const form = document.getElementById("announcementForm");
  const enabled = document.getElementById("barEnabled");
  const message = document.getElementById("barMessage");
  const buttonLabel = document.getElementById("buttonLabel");
  const buttonLink = document.getElementById("buttonLink");
  const preview = document.getElementById("announcementPreview");
  const previewMessages = preview.querySelectorAll(".announcementMessage");
  const previewActions = preview.querySelectorAll(".announcementLink");
  const count = document.getElementById("messageCount");
  const status = document.getElementById("saveStatus");
  const readSettings = () => ({ enabled: enabled.checked, message: message.value.trim(), buttonLabel: buttonLabel.value.trim(), buttonLink: buttonLink.value });
  const render = () => {
    preview.classList.toggle("is-hidden", !enabled.checked);
    previewMessages.forEach((node) => { node.textContent = message.value.trim() || defaults.message; });
    previewActions.forEach((node) => { node.innerHTML = `${buttonLabel.value.trim() || defaults.buttonLabel} <span aria-hidden="true">↗</span>`; node.href = buttonLink.value; });
    count.textContent = `${message.value.length} / 72`;
  };
  try {
    const saved = JSON.parse(localStorage.getItem("clothyfitAnnouncement") || "null");
    if (saved) { enabled.checked = saved.enabled !== false; message.value = saved.message || defaults.message; buttonLabel.value = saved.buttonLabel || defaults.buttonLabel; buttonLink.value = saved.buttonLink || defaults.buttonLink; }
  } catch (_) {}
  [enabled, message, buttonLabel, buttonLink].forEach((field) => field.addEventListener("input", render));
  [enabled, buttonLink].forEach((field) => field.addEventListener("change", render));
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const settings = readSettings();
    if (!settings.message || !settings.buttonLabel) { status.textContent = "Add a message and button label first."; return; }
    localStorage.setItem("clothyfitAnnouncement", JSON.stringify(settings));
    status.textContent = "Saved in this browser. Storefront preview updated.";
    window.setTimeout(() => { status.textContent = ""; }, 4500);
  });
  document.getElementById("resetButton").addEventListener("click", () => {
    enabled.checked = defaults.enabled; message.value = defaults.message; buttonLabel.value = defaults.buttonLabel; buttonLink.value = defaults.buttonLink;
    localStorage.removeItem("clothyfitAnnouncement"); status.textContent = "Default announcement restored."; render();
  });
  render();

  const imageInput = document.getElementById("heroImages");
  const videoInput = document.getElementById("heroVideoFile");
  const imageThumbs = document.getElementById("imageThumbs");
  const videoThumb = document.getElementById("videoThumb");
  const mediaStatus = document.getElementById("mediaStatus");
  let stagedImages = [];
  let stagedMotion = null;
  const dbRequest = indexedDB.open("clothyfit-preview", 2);
  dbRequest.onupgradeneeded = () => { if (!dbRequest.result.objectStoreNames.contains("hero")) dbRequest.result.createObjectStore("hero", { keyPath: "id" }); if (!dbRequest.result.objectStoreNames.contains("categoryImages")) dbRequest.result.createObjectStore("categoryImages", { keyPath: "id" }); };
  const dbReady = new Promise((resolve, reject) => { dbRequest.addEventListener("success", () => resolve(dbRequest.result), { once: true }); dbRequest.addEventListener("error", () => reject(dbRequest.error), { once: true }); });
  window.clothyfitPreviewDbReady = dbReady;
  const withStore = async (mode, run) => {
    const db = await dbReady;
    return new Promise((resolve, reject) => {
      const tx = db.transaction("hero", mode);
      let result;
      run(tx.objectStore("hero"), (value) => { result = value; });
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error("Hero media transaction was cancelled."));
    });
  };
  const fileRecord = (file, id) => ({ id, name: file.name, type: file.type || "application/octet-stream", blob: file, href: "" });
  function renderStaged() {
    imageThumbs.replaceChildren();
    stagedImages.forEach((item) => {
      const url = URL.createObjectURL(item.blob); const tile = document.createElement("div"); tile.className = "upload-thumb-card";
      const imageBox = document.createElement("div"); imageBox.className = "upload-thumb";
      const img = document.createElement("img"); img.src = url; img.alt = item.name;
      const label = document.createElement("span"); label.textContent = item.name;
      imageBox.append(img, label);
      const destination = document.createElement("input"); destination.type = "text"; destination.className = "hero-link-field"; destination.value = item.href || ""; destination.placeholder = "Optional product link (e.g. #product-henley)"; destination.setAttribute("aria-label", `Optional click destination for ${item.name}`);
      destination.addEventListener("input", () => { item.href = destination.value.trim(); });
      tile.append(imageBox, destination); imageThumbs.append(tile);
    });
    imageInput.closest(".upload-panel").querySelector(".field-label span").textContent = `${stagedImages.length} / 6`;
    videoThumb.replaceChildren();
    if (!stagedMotion) { videoThumb.innerHTML = "<span>No campaign motion uploaded</span>"; return; }
    const url = URL.createObjectURL(stagedMotion.blob);
    if (stagedMotion.type === "image/gif") { const img = document.createElement("img"); img.src = url; img.alt = "GIF campaign preview"; videoThumb.append(img); }
    else { const video = document.createElement("video"); video.src = url; video.muted = true; video.playsInline = true; video.autoplay = true; video.loop = true; videoThumb.append(video); }
  }
  async function loadSavedMedia() {
    try {
      const records = await withStore("readonly", (store, resolve) => { const request = store.getAll(); request.onsuccess = () => resolve(request.result); });
      stagedImages = records.filter((r) => r.id.startsWith("image-")).sort((a,b) => a.id.localeCompare(b.id));
      stagedMotion = records.find((r) => r.id === "motion") || null; renderStaged();
    } catch (_) { mediaStatus.textContent = "Browser storage is unavailable here."; }
  }
  imageInput.addEventListener("change", () => {
    const files = [...imageInput.files].filter((f) => f.type.startsWith("image/"));
    if (files.length > 6) { mediaStatus.textContent = "Choose up to six images."; imageInput.value = ""; return; }
    stagedImages = files.map((f, i) => fileRecord(f, `image-${String(i).padStart(2, "0")}`)); renderStaged(); mediaStatus.textContent = "Ready to save. Original files are kept.";
  });
  videoInput.addEventListener("change", () => {
    const file = videoInput.files[0]; if (!file) return;
    if (!(file.type.startsWith("video/") || file.type === "image/gif")) { mediaStatus.textContent = "Choose a GIF or video file."; return; }
    stagedMotion = fileRecord(file, "motion"); renderStaged(); mediaStatus.textContent = "Motion preview ready. Original file is kept.";
  });
  document.getElementById("saveHeroMedia").addEventListener("click", async () => {
    try {
      await withStore("readwrite", (store, resolve) => { const request = store.getAll(); request.onsuccess = () => { const keep = request.result.filter((record) => record.id.startsWith("category-") || record.id.startsWith("about-")); store.clear(); keep.forEach((record) => store.put(record)); [...stagedImages, ...(stagedMotion ? [stagedMotion] : [])].forEach((record) => store.put(record)); resolve(); }; });
      localStorage.setItem("clothyfitHeroMediaUpdated", String(Date.now())); mediaStatus.textContent = "Hero media saved in this browser.";
    } catch (_) { mediaStatus.textContent = "Could not save. Try fewer or smaller files."; }
  });
  document.getElementById("clearHeroMedia").addEventListener("click", async () => {
    stagedImages = []; stagedMotion = null; imageInput.value = ""; videoInput.value = ""; renderStaged();
    try { await withStore("readwrite", (store, resolve) => { const request = store.getAll(); request.onsuccess = () => { request.result.filter((record) => record.id.startsWith("image-") || record.id === "motion").forEach((record) => { store.delete(record.id); }); resolve(); }; }); localStorage.setItem("clothyfitHeroMediaUpdated", String(Date.now())); mediaStatus.textContent = "Reference campaign image restored."; }
    catch (_) { mediaStatus.textContent = "Could not clear browser media."; }
  });
  loadSavedMedia();
})();
(() => {
  const defaults = ["Henley tees", "Waffle knit", "Baggy fits", "Bonkers pants", "Oversized tees"];
  const list = document.getElementById("categoryAdminList");
  if (!list) return;
  let categories = defaults.slice();
  const imageRecords = new Map();
  const pendingImages = new Map();
  const imageUrls = new Map();
  try { const saved = JSON.parse(localStorage.getItem("clothyfitCategories") || "null"); if (Array.isArray(saved) && saved.length) categories = saved; } catch (_) {}
  const categoryRequest = indexedDB.open("clothyfit-preview", 2);
  categoryRequest.onupgradeneeded = () => { if (!categoryRequest.result.objectStoreNames.contains("hero")) categoryRequest.result.createObjectStore("hero", { keyPath: "id" }); if (!categoryRequest.result.objectStoreNames.contains("categoryImages")) categoryRequest.result.createObjectStore("categoryImages", { keyPath: "id" }); };
  const categoryDBReady = new Promise((resolve, reject) => { categoryRequest.onsuccess = () => resolve(categoryRequest.result); categoryRequest.onerror = () => reject(categoryRequest.error); });
  async function readCategoryImages() {
    try {
      const db = await categoryDBReady;
      const records = await new Promise((resolve, reject) => { const tx = db.transaction("hero", "readonly"); const req = tx.objectStore("hero").getAll(); req.onsuccess = () => resolve(req.result.filter((record) => record.id.startsWith("category-"))); req.onerror = () => reject(req.error); });
      records.forEach((record) => { const index = Number(record.id.slice("category-".length)); if (Number.isInteger(index)) { imageRecords.set(index, record); imageUrls.set(index, URL.createObjectURL(record.blob)); } });
      render();
    } catch (_) {}
  }
  function render() {
    list.replaceChildren();
    categories.forEach((name, index) => {
      const row = document.createElement("div"); row.className = "category-admin-row";
      const number = document.createElement("span"); number.textContent = String(index + 1).padStart(2, "0");
      const picker = document.createElement("label"); picker.className = "category-image-picker"; picker.setAttribute("aria-label", `Select image for ${name}`);
      const thumb = document.createElement("img"); thumb.className = "category-admin-thumb"; thumb.src = imageUrls.get(index) || categoryImage(name); thumb.alt = `${name} category image preview`;
      const pickerText = document.createElement("span"); pickerText.textContent = "Choose image";
      const fileInput = document.createElement("input"); fileInput.type = "file"; fileInput.accept = "image/*"; fileInput.setAttribute("aria-label", `Choose image for ${name}`);
      fileInput.addEventListener("change", () => { const file = fileInput.files[0]; if (!file || !file.type.startsWith("image/")) return; if (imageUrls.has(index)) URL.revokeObjectURL(imageUrls.get(index)); const url = URL.createObjectURL(file); imageUrls.set(index, url); pendingImages.set(index, file); thumb.src = url; });
      picker.append(thumb, pickerText, fileInput);
      const input = document.createElement("input"); input.className = "category-name-input"; input.type = "text"; input.maxLength = 40; input.value = name; input.setAttribute("aria-label", `Category ${index + 1} name`);
      input.addEventListener("input", () => { categories[index] = input.value; });
      const remove = document.createElement("button"); remove.className = "category-remove"; remove.type = "button"; remove.textContent = "Remove"; remove.setAttribute("aria-label", `Remove ${name}`);
      remove.addEventListener("click", () => {
        categories.splice(index, 1); pendingImages.delete(index); imageRecords.delete(index);
        for (let i = index + 1; i < categories.length + 1; i++) { if (pendingImages.has(i)) { pendingImages.set(i - 1, pendingImages.get(i)); pendingImages.delete(i); } if (imageRecords.has(i)) { imageRecords.set(i - 1, imageRecords.get(i)); imageRecords.delete(i); } if (imageUrls.has(i)) { imageUrls.set(i - 1, imageUrls.get(i)); imageUrls.delete(i); } }
        render();
      });
      row.append(number, picker, input, remove); list.append(row);
    });
    document.getElementById("addCategory").disabled = categories.length >= 12;
  }
  document.getElementById("addCategory").addEventListener("click", () => { if (categories.length < 12) { categories.push(`New category ${categories.length + 1}`); render(); const inputs = list.querySelectorAll("input"); inputs[inputs.length - 1]?.focus(); } });
  document.getElementById("saveCategories").addEventListener("click", async () => {
    categories = categories.map((value) => value.trim()).filter(Boolean);
    if (!categories.length) categories = defaults.slice();
    render(); localStorage.setItem("clothyfitCategories", JSON.stringify(categories));
    const status = document.getElementById("categoryStatus");
    try {
      pendingImages.forEach((blob, index) => imageRecords.set(index, { id: `category-${index}`, blob, type: blob.type, name: categories[index] || `Category ${index + 1}` }));
      const db = await categoryDBReady;
      await new Promise((resolve, reject) => { const tx = db.transaction("hero", "readwrite"); const store = tx.objectStore("hero"); const request = store.getAll(); request.onsuccess = () => { const keep = request.result.filter((record) => !record.id.startsWith("category-")); store.clear(); keep.forEach((record) => store.put(record)); imageRecords.forEach((record, index) => store.put({ ...record, id: `category-${index}` })); }; tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error); });
      pendingImages.clear(); localStorage.setItem("clothyfitCategoriesUpdated", String(Date.now())); status.textContent = "Categories and selected images saved in this browser.";
    } catch (_) { status.textContent = "Category names saved, but image storage failed. Try a smaller image."; }
    window.setTimeout(() => { status.textContent = ""; }, 4500);
  });
  render();
  readCategoryImages();
  function categoryImage(name) {
    const value = name.toLowerCase();
    if (value.includes("henley")) return "assets/demo-henley.jpg";
    if (value.includes("waffle")) return "assets/demo-waffle-knit.jpg";
    if (value.includes("baggy")) return "assets/demo-baggy-on-model.jpg";
    if (value.includes("bonker") || value.includes("pant")) return "assets/demo-baggy-pants.jpg";
    if (value.includes("oversized") || value.includes("tee")) return "assets/demo-streetwear-fit.jpg";
    return "assets/demo-model-campaign.png";
  }
})();
(() => {
  const links = [...document.querySelectorAll(".admin-sidebar .sidebar-link[href^='#']")];
  const sync = () => { const hash = location.hash || "#announcement-settings"; links.forEach((link) => link.classList.toggle("active", link.getAttribute("href") === hash)); };
  window.addEventListener("hashchange", sync); sync();
})();
(() => {
  const defaults = ["assets/demo-model-campaign.png", "assets/demo-baggy-on-model.jpg", "assets/demo-streetwear-fit.jpg"];
  const pending = new Map();
  const saved = new Map();
  const objectUrls = new Map();
  const status = document.getElementById("aboutImageStatus");
  if (!status) return;
  const dbReady = window.clothyfitPreviewDbReady || new Promise((resolve, reject) => { const request = indexedDB.open("clothyfit-preview", 2); request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains("hero")) request.result.createObjectStore("hero", { keyPath: "id" }); if (!request.result.objectStoreNames.contains("categoryImages")) request.result.createObjectStore("categoryImages", { keyPath: "id" }); }; request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
  function setPreview(index, url) { document.getElementById(`aboutPreview${index}`).src = url || defaults[index]; }
  async function load() {
    try {
      const db = await dbReady;
      const records = await new Promise((resolve, reject) => { const req = db.transaction("hero", "readonly").objectStore("hero").getAll(); req.onsuccess = () => resolve(req.result.filter((r) => r.id.startsWith("about-"))); req.onerror = () => reject(req.error); });
      records.forEach((record) => { const index = Number(record.id.slice("about-".length)); if (index >= 0 && index < 3) { saved.set(index, record); const url = URL.createObjectURL(record.blob); objectUrls.set(index, url); setPreview(index, url); } });
    } catch (_) { status.textContent = "Image previews are unavailable in this browser."; }
  }
  defaults.forEach((_, index) => {
    document.getElementById(`aboutFile${index}`).addEventListener("change", (event) => {
      const file = event.target.files[0]; if (!file || !file.type.startsWith("image/")) return;
      if (objectUrls.has(index)) URL.revokeObjectURL(objectUrls.get(index));
      const url = URL.createObjectURL(file); objectUrls.set(index, url); pending.set(index, file); setPreview(index, url);
      status.textContent = `About image ${String(index + 1).padStart(2, "0")} preview ready. Save to publish it in this preview.`;
    });
  });
  document.getElementById("saveAboutImages").addEventListener("click", async () => {
    status.textContent = "Opening image storage…";
    try {
      const db = await dbReady;
      status.textContent = "Writing About image files…";
      pending.forEach((blob, index) => saved.set(index, { id: `about-${index}`, blob, type: blob.type, name: blob.name }));
      await new Promise((resolve, reject) => { const tx = db.transaction("hero", "readwrite"); const store = tx.objectStore("hero"); tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error || new Error("Image save transaction aborted.")); const req = store.getAll(); req.onsuccess = () => { try { const keep = req.result.filter((r) => !r.id.startsWith("about-")); store.clear(); keep.forEach((r) => store.put(r)); saved.forEach((r, index) => store.put({ ...r, id: `about-${index}` })); } catch (error) { reject(error); } }; req.onerror = () => reject(req.error); });
      pending.clear(); localStorage.setItem("clothyfitAboutImagesUpdated", String(Date.now())); status.textContent = "About images saved in this browser.";
    } catch (_) { status.textContent = "Could not save About images. Try a smaller file."; }
  });
  document.getElementById("resetAboutImages").addEventListener("click", async () => {
    try {
      const db = await dbReady;
      await new Promise((resolve, reject) => { const tx = db.transaction("hero", "readwrite"); const store = tx.objectStore("hero"); const req = store.getAll(); req.onsuccess = () => req.result.filter((r) => r.id.startsWith("about-")).forEach((r) => store.delete(r.id)); tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); });
      pending.clear(); saved.clear(); objectUrls.forEach(URL.revokeObjectURL); objectUrls.clear(); defaults.forEach((_, index) => { setPreview(index, defaults[index]); document.getElementById(`aboutFile${index}`).value = ""; });
      localStorage.setItem("clothyfitAboutImagesUpdated", String(Date.now())); status.textContent = "Sample About images restored.";
    } catch (_) { status.textContent = "Could not restore sample images."; }
  });
  load();
})();

