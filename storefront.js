(() => {
  try { const contact=JSON.parse(localStorage.getItem("clothyfitContact")||"{}");const email=document.querySelector(".contact-email");if(email&&contact.email){email.textContent=`${contact.email} ↗`;email.href=`mailto:${contact.email}`;}const intro=document.querySelector(".contact-heading>p:not(.eyebrow)");if(intro&&contact.message)intro.textContent=contact.message;const insta=document.getElementById("contactInstagram");if(insta&&contact.instagramUrl){insta.href=contact.instagramUrl;const label=insta.querySelector("span");if(label)label.textContent=`${contact.instagramName||"Instagram"} ↗`;insta.hidden=false;}const whatsapp=document.getElementById("contactWhatsapp"),digits=String(contact.phone||"").replace(/\D/g,"");if(whatsapp&&digits){const international=digits.length===10?`91${digits}`:digits;whatsapp.href=`https://wa.me/${international}`;whatsapp.hidden=false;}if(contact.brandSaved){const req=indexedDB.open("clothyfit-preview",2);req.onsuccess=()=>{const get=req.result.transaction("hero","readonly").objectStore("hero").get("contact-brand");get.onsuccess=()=>{if(get.result?.blob)document.querySelectorAll(".contact-brand-image").forEach(img=>{img.src=URL.createObjectURL(get.result.blob);img.hidden=false})}}} } catch {}
  const defaults = { enabled: true, message: "Henley + waffle-knit fits are here.", buttonLabel: "SHOP NOW", buttonLink: "#collections" };
  const bar = document.getElementById("announcementBar");
  const menuButton = document.querySelector(".menu-toggle");
  const nav = document.querySelector(".main-nav");
  function applyAnnouncement(settings) {
    if (!bar) return;
    const value = { ...defaults, ...settings };
    bar.classList.toggle("is-hidden", !value.enabled);
    bar.querySelectorAll(".announcementMessage").forEach((node) => { node.textContent = value.message; });
    bar.querySelectorAll(".announcementLink").forEach((node) => { node.innerHTML = `${value.buttonLabel} <span aria-hidden="true">↗</span>`; node.href = value.buttonLink; });
  }
  try { applyAnnouncement(JSON.parse(localStorage.getItem("clothyfitAnnouncement") || "{}")); } catch (_) { applyAnnouncement(defaults); }
  window.addEventListener("storage", (event) => {
    if (event.key === "clothyfitAnnouncement") { try { applyAnnouncement(JSON.parse(event.newValue || "{}")); } catch (_) { applyAnnouncement(defaults); } }
    if (event.key === "clothyfitHeroMediaUpdated") loadHeroMedia();
    if (event.key === "clothyfitProductsUpdated") document.dispatchEvent(new Event("clothyfit:products-updated"));
  });
  menuButton?.addEventListener("click", () => { const open = nav.classList.toggle("open"); menuButton.setAttribute("aria-expanded", String(open)); menuButton.setAttribute("aria-label", open ? "Close navigation" : "Open navigation"); });
  nav?.querySelectorAll("a").forEach((item) => item.addEventListener("click", () => { nav.classList.remove("open"); menuButton?.setAttribute("aria-expanded", "false"); menuButton?.setAttribute("aria-label", "Open navigation"); }));

  const image = document.getElementById("heroMedia");
  const video = document.getElementById("heroVideo");
  const mediaLink = document.getElementById("heroMediaLink");
  const count = document.getElementById("heroSlideCount");
  if (!image || !video || !mediaLink || !count) return;
  const fallback = "assets/hero-models-reference.png";
  let slides = [{ type: "image", url: fallback }];
  let current = 0;
  let timer;
  let currentObjectUrls = [];
  function showSlide(index) {
    if (!slides.length) return;
    current = (index + slides.length) % slides.length;
    const item = slides[current];
    clearTimeout(timer);
    video.pause(); video.removeAttribute("src"); video.load(); video.hidden = true; image.hidden = true;
    if (item.href) { mediaLink.href = item.href; mediaLink.removeAttribute("aria-hidden"); mediaLink.tabIndex = 0; mediaLink.setAttribute("aria-label", "Open related product or page"); }
    else { mediaLink.removeAttribute("href"); mediaLink.setAttribute("aria-hidden", "true"); mediaLink.tabIndex = -1; mediaLink.removeAttribute("aria-label"); }
    if (item.type === "motion-video") {
      video.src = item.url; video.hidden = false; video.currentTime = 0; video.play().catch(() => {});
      timer = setTimeout(() => showSlide(current + 1), 10000);
    } else if (item.type === "motion-gif") {
      image.src = item.url; image.hidden = false; timer = setTimeout(() => showSlide(current + 1), 10000);
    } else {
      image.src = item.url; image.hidden = false;
      if (slides.length > 1) timer = setTimeout(() => showSlide(current + 1), 5000);
    }
    count.textContent = `${String(current + 1).padStart(2, "0")} / ${String(slides.length).padStart(2, "0")}`;
  }
  async function loadHeroMedia() {
    try {
      const db = await new Promise((resolve, reject) => { const req = indexedDB.open("clothyfit-preview", 2); req.onupgradeneeded = () => { const d = req.result; if (!d.objectStoreNames.contains("hero")) d.createObjectStore("hero", { keyPath: "id" }); if (!d.objectStoreNames.contains("categoryImages")) d.createObjectStore("categoryImages", { keyPath: "id" }); }; req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error); });
      const records = await new Promise((resolve, reject) => { const req = db.transaction("hero", "readonly").objectStore("hero").getAll(); req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error); });
      currentObjectUrls.forEach(URL.revokeObjectURL); currentObjectUrls = [];
      const images = records.filter((r) => r.id.startsWith("image-")).sort((a, b) => a.id.localeCompare(b.id)).map((r) => { const url = URL.createObjectURL(r.blob); currentObjectUrls.push(url); return { type: "image", url }; });
      const motion = records.find((r) => r.id === "motion");
      const defaults=(window.clothyfitCatalog?.streetPhotos||[]).slice(0,5).map(url=>({type:"image",url}));
      slides = images.length ? images : defaults.length===5?defaults:[{type:"image",url:fallback}];
      if (motion) { const url = URL.createObjectURL(motion.blob); currentObjectUrls.push(url); slides.push({ type: motion.type === "image/gif" ? "motion-gif" : "motion-video", url }); }
      else if(!images.length) slides.push({type:"motion-video",url:"assets/demo-campaign-video.mp4"});
      showSlide(0);
    } catch (_) { showSlide(0); }
  }
  document.getElementById("heroPrev")?.addEventListener("click", () => showSlide(current - 1));
  document.getElementById("heroNext")?.addEventListener("click", () => showSlide(current + 1));
  loadHeroMedia();
})();
(() => {
  const grid = document.getElementById("categoryGrid");
  const previous = document.getElementById("categoryPrev");
  const next = document.getElementById("categoryNext");
  if (!grid || !previous || !next) return;
  let categoryObjectUrls = [];
  function cardImage(name, index) {
    const value = name.toLowerCase();
    if (value.includes("henley")) return "assets/demo-henley.jpg";
    if (value.includes("waffle")) return "assets/demo-waffle-knit.jpg";
    if (value.includes("baggy")) return "assets/demo-baggy-on-model.jpg";
    if (value.includes("bonker") || value.includes("pant")) return "assets/demo-baggy-pants.jpg";
    return ["assets/demo-model-campaign.png", "assets/demo-henley.jpg", "assets/demo-waffle-knit.jpg", "assets/demo-baggy-on-model.jpg"][index % 4];
  }
  function updateArrows() {
    const overflowing = grid.scrollWidth > grid.clientWidth + 2;
    previous.hidden = next.hidden = !overflowing;
  }
  function renderCategories(names) {
    if (!Array.isArray(names) || !names.length) return;
    grid.replaceChildren();
    names.slice(0, 12).forEach((name, index) => {
      const card = document.createElement("a"); card.className = "category-card"; card.href = `collections.html?category=${encodeURIComponent(name)}`; card.dataset.category = name;
      const img = document.createElement("img"); img.src = cardImage(name, index); img.alt = "";
      const title = document.createElement("span"); title.className = "category-title"; title.append(document.createTextNode(name + " "));
      const arrow = document.createElement("b"); arrow.textContent = "↗"; title.append(arrow); card.append(img, title); grid.append(card);
    });
    grid.scrollLeft = 0; requestAnimationFrame(updateArrows);
  }
  async function loadCategoryImages() {
    try {
      const db = await new Promise((resolve, reject) => { const req = indexedDB.open("clothyfit-preview", 2); req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains("hero")) req.result.createObjectStore("hero", { keyPath: "id" }); if (!req.result.objectStoreNames.contains("categoryImages")) req.result.createObjectStore("categoryImages", { keyPath: "id" }); }; req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error); });
      const records = await new Promise((resolve, reject) => { const req = db.transaction("hero", "readonly").objectStore("hero").getAll(); req.onsuccess = () => resolve(req.result.filter((record) => record.id.startsWith("category-"))); req.onerror = () => reject(req.error); });
      categoryObjectUrls.forEach(URL.revokeObjectURL); categoryObjectUrls = [];
      records.forEach((record) => { const index = Number(record.id.slice("category-".length)); const card = grid.querySelectorAll(".category-card")[index]; if (card) { const url = URL.createObjectURL(record.blob); categoryObjectUrls.push(url); card.querySelector("img").src = url; } });
      requestAnimationFrame(updateArrows);
    } catch (_) {}
  }
  try { const saved = JSON.parse(localStorage.getItem("clothyfitCategories") || "null"); if (saved) renderCategories(saved); } catch (_) {}
  loadCategoryImages();
  previous.addEventListener("click", () => grid.scrollBy({ left: -grid.clientWidth * .82, behavior: "smooth" }));
  next.addEventListener("click", () => grid.scrollBy({ left: grid.clientWidth * .82, behavior: "smooth" }));
  grid.addEventListener("scroll", updateArrows, { passive: true });
  window.addEventListener("resize", updateArrows);
  window.addEventListener("storage", (event) => {
    if (event.key === "clothyfitCategories") { try { renderCategories(JSON.parse(event.newValue || "[]")); } catch (_) {} loadCategoryImages(); }
    if (event.key === "clothyfitCategoriesUpdated") loadCategoryImages();
  });
  requestAnimationFrame(updateArrows);
})();
(() => {
  const dropdown = document.getElementById("categoryDropdown");
  const toggle = document.getElementById("categoryDropdownToggle");
  const menu = document.getElementById("categoryDropdownMenu");
  const nav = document.querySelector(".main-nav");
  if (!dropdown || !toggle || !menu) return;
  function renderMenu(names) {
    const fallback = [...document.querySelectorAll("#categoryGrid .category-card")].map((card) => card.dataset.category).filter(Boolean);
    const items = Array.isArray(names) && names.length ? names : fallback;
    menu.replaceChildren();
    items.forEach((name) => { const link = document.createElement("a"); link.href = `collections.html?category=${encodeURIComponent(name)}`; link.textContent = name; link.setAttribute("role", "menuitem"); link.addEventListener("click", () => { closeMenu(); if (window.matchMedia("(max-width: 680px)").matches) { nav?.classList.remove("open"); document.querySelector(".menu-toggle")?.setAttribute("aria-expanded", "false"); } }); menu.append(link); });
  }
  function openMenu() { dropdown.classList.add("is-open"); menu.hidden = false; toggle.setAttribute("aria-expanded", "true"); }
  function closeMenu() { dropdown.classList.remove("is-open"); menu.hidden = true; toggle.setAttribute("aria-expanded", "false"); }
  renderMenu();
  toggle.addEventListener("click", (event) => { event.stopPropagation(); if (menu.hidden) openMenu(); else closeMenu(); });
  document.addEventListener("click", (event) => { if (!dropdown.contains(event.target)) closeMenu(); });
  document.addEventListener("keydown", (event) => { if (event.key === "Escape") { closeMenu(); toggle.focus(); } });
  window.addEventListener("storage", (event) => { if (event.key === "clothyfitCategories") { try { renderMenu(JSON.parse(event.newValue || "[]")); } catch (_) { renderMenu(); } } });

  document.querySelector(".new-arrival-nav")?.addEventListener("click", () => {
    const section = document.getElementById("new-arrival");
    if (!section) return;
    section.classList.remove("arrival-focus"); void section.offsetWidth; section.classList.add("arrival-focus");
    window.setTimeout(() => section.classList.remove("arrival-focus"), 1200);
  });
  document.querySelectorAll(".wishlist-heart").forEach((button) => button.addEventListener("click", () => {
    const active = button.getAttribute("aria-pressed") !== "true";
    button.setAttribute("aria-pressed", String(active)); button.classList.toggle("is-wished", active); button.textContent = active ? "♥" : "♡";
  }));
  let cartCount = 0;
  const badge = document.querySelector(".bag-count");
  const feedback = document.getElementById("cartFeedback");
  document.querySelectorAll(".arrival-product[data-product-id]").forEach(card=>{const id=card.dataset.productId;try{const p=JSON.parse(localStorage.getItem(`clothyfitProduct:${id}`)||"{}");const name=card.querySelector("h3");if(p.name&&name){const link=name.querySelector("a");if(link)link.textContent=p.name;else name.textContent=p.name;}const prices=card.querySelector(".product-prices");if(prices){if(p.price)prices.querySelector("strong").textContent=p.price;if(p.mrp)prices.querySelector("s").textContent=p.mrp;}const fallback=window.clothyfitCatalog?.products.find(item=>item.id===id)?.localImage;const image=card.querySelector(".arrival-photo img");if(image){image.src=p.image&&/^(assets\/|data:image\/)/i.test(p.image)?p.image:(window.clothyfitCatalog?.products.find(item=>item.id===id)?.image||image.src);image.onerror=()=>{if(fallback)image.src=fallback;};}card.hidden=p.newArrival===false;document.querySelectorAll(`#best-sellers a[href="product.html?id=${id}"]`).forEach(link=>{const bestCard=link.closest(".arrival-product");if(bestCard){bestCard.hidden=p.bestSeller===false;if(p.name){const title=bestCard.querySelector("h3 a");if(title)title.textContent=p.name;}if(p.price)bestCard.querySelector("strong").textContent=p.price;if(p.mrp)bestCard.querySelector("s").textContent=p.mrp;const bestImage=bestCard.querySelector(".arrival-photo img");if(bestImage){bestImage.src=p.image&&/^(assets\/|data:image\/)/i.test(p.image)?p.image:(window.clothyfitCatalog?.products.find(item=>item.id===id)?.image||bestImage.src);bestImage.onerror=()=>{if(fallback)bestImage.src=fallback;};}}})}catch{}});
  let productImageUrls=[];async function loadProductImages(){try{const req=indexedDB.open("clothyfit-preview",2),db=await new Promise((r,j)=>{req.onsuccess=()=>r(req.result);req.onerror=()=>j(req.error)}),records=await new Promise((r,j)=>{const q=db.transaction("hero","readonly").objectStore("hero").getAll();q.onsuccess=()=>r(q.result);q.onerror=()=>j(q.error)});productImageUrls.forEach(URL.revokeObjectURL);productImageUrls=[];document.querySelectorAll(".arrival-product[data-product-id]").forEach(card=>{const rec=records.find(x=>x.id===`product-${card.dataset.productId}-0`);if(rec?.blob?.size){const url=URL.createObjectURL(rec.blob);productImageUrls.push(url);const fallback=window.clothyfitCatalog?.products.find(item=>item.id===card.dataset.productId)?.localImage;const targets=[card.querySelector(".arrival-photo img"),...document.querySelectorAll(`#best-sellers a[href="product.html?id=${card.dataset.productId}"] img`)];targets.filter(Boolean).forEach(i=>{i.src=url;i.onerror=()=>{if(fallback)i.src=fallback;};});}})}catch{}}loadProductImages();document.addEventListener("clothyfit:products-updated",loadProductImages);
  document.querySelectorAll(".add-to-cart").forEach((button) => button.addEventListener("click", () => {
    cartCount += 1; if (badge) badge.textContent = String(cartCount);
    if (feedback) { feedback.textContent = `${button.closest(".arrival-product").querySelector("h3").textContent} added to your bag.`; window.setTimeout(() => { feedback.textContent = ""; }, 2500); }
  }));
  document.getElementById("contactForm")?.addEventListener("submit",event=>{event.preventDefault();const form=event.currentTarget;document.getElementById("contactFeedback").textContent="Thanks for reaching out. The message form will send enquiries after backend setup.";form.reset();});
})();
(() => {
  const section = document.querySelector(".about-carousel");
  const slides = [...document.querySelectorAll(".about-slide")];
  const dots = document.getElementById("aboutDots");
  const count = document.getElementById("aboutCount");
  if (!section || !slides.length || !dots || !count) return;
  let aboutImageUrls = [];
  let current = 0;
  let timer;
  function show(index) {
    current = (index + slides.length) % slides.length;
    slides.forEach((slide, i) => { const active = i === current; slide.classList.toggle("is-active", active); slide.setAttribute("aria-hidden", String(!active)); });
    [...dots.children].forEach((dot, i) => { dot.classList.toggle("is-active", i === current); dot.setAttribute("aria-current", i === current ? "true" : "false"); });
    count.textContent = `${String(current + 1).padStart(2, "0")} / ${String(slides.length).padStart(2, "0")}`;
  }
  function restart() { clearInterval(timer); timer = window.setInterval(() => show(current + 1), 3000); }
  slides.forEach((_, index) => { const dot = document.createElement("button"); dot.className = "about-dot"; dot.type = "button"; dot.setAttribute("aria-label", `Show About slide ${index + 1}`); dot.addEventListener("click", () => { show(index); restart(); }); dots.append(dot); });
  document.getElementById("aboutPrev")?.addEventListener("click", () => { show(current - 1); restart(); });
  document.getElementById("aboutNext")?.addEventListener("click", () => { show(current + 1); restart(); });
  section.addEventListener("mouseenter", () => clearInterval(timer));
  section.addEventListener("mouseleave", restart);
  section.addEventListener("focusin", () => clearInterval(timer));
  section.addEventListener("focusout", restart);
  async function loadAboutImages() {
    try {
      const db = await new Promise((resolve, reject) => { const req = indexedDB.open("clothyfit-preview", 1); req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains("hero")) req.result.createObjectStore("hero", { keyPath: "id" }); }; req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error); });
      const records = await new Promise((resolve, reject) => { const req = db.transaction("hero", "readonly").objectStore("hero").getAll(); req.onsuccess = () => resolve(req.result.filter((r) => r.id.startsWith("about-"))); req.onerror = () => reject(req.error); });
      aboutImageUrls.forEach(URL.revokeObjectURL); aboutImageUrls = [];
      records.forEach((record) => { const index = Number(record.id.slice("about-".length)); if (slides[index]) { const url = URL.createObjectURL(record.blob); aboutImageUrls.push(url); const img = slides[index].querySelector("img"); if (img) img.src = url; } });
    } catch (_) {}
  }
  window.addEventListener("storage", (event) => { if (event.key === "clothyfitAboutImagesUpdated") loadAboutImages(); });
  loadAboutImages();
  show(0); restart();
})();

(() => {
 const catalog=window.clothyfitCatalog?.products||[];if(!catalog.length)return;
 const read=id=>{try{return JSON.parse(localStorage.getItem(`clothyfitProduct:${id}`)||"{}")}catch{return{}}};
 const normalize=p=>{const saved=read(p.id),image=saved.image&&!/^https?:/i.test(String(saved.image))?saved.image:p.image;return{...p,...saved,image,localImage:p.localImage}};
 function productCard(raw,best=false){const p=normalize(raw),price=Number(String(p.price).replace(/[^\d.]/g,""))||raw.price,mrp=Number(String(p.mrp).replace(/[^\d.]/g,""))||raw.mrp,card=document.createElement("article");card.className="arrival-product";card.dataset.productId=p.id;const photo=document.createElement("div");photo.className="arrival-photo";const link=document.createElement("a");link.className="product-photo-link";link.href=`product.html?id=${encodeURIComponent(p.id)}`;const img=document.createElement("img");img.src=p.image||raw.image;img.alt=p.name;img.onerror=()=>{if(raw.localImage)img.src=raw.localImage};link.append(img);const badge=document.createElement("span");badge.className="product-new"+(best?" bestseller-tag":"");badge.textContent=best?"BEST SELLER":"NEW IN";const discount=document.createElement("span");discount.className="product-discount";discount.textContent=`−${Math.round((mrp-price)/mrp*100)}%`;const heart=document.createElement("button");heart.className="wishlist-heart";heart.type="button";heart.textContent="♡";heart.setAttribute("aria-label",`Add ${p.name} to wishlist`);photo.append(link,badge,discount,heart);const info=document.createElement("div");info.className="arrival-product-info";info.innerHTML=`<h3><a href="product.html?id=${encodeURIComponent(p.id)}">${p.name}</a></h3><div class="product-prices"><strong>₹${price.toLocaleString("en-IN")}</strong><s>₹${mrp.toLocaleString("en-IN")}</s></div><button class="add-to-cart" type="button">Add to cart <span>↗</span></button>`;card.append(photo,info);return card}
 function render(){const newGrid=document.querySelector("#new-arrival .arrival-grid"),bestGrid=document.querySelector("#best-sellers .arrival-grid");if(newGrid){const chosen=catalog.map(normalize).filter(p=>p.newArrival!==false).slice(0,8);if(chosen.length)newGrid.replaceChildren(...chosen.map(p=>productCard(p)))}if(bestGrid){let chosen=catalog.map(normalize).filter(p=>p.bestSeller);if(chosen.length<4)chosen=catalog.filter(p=>p.bestSeller).slice(0,4);bestGrid.replaceChildren(...chosen.slice(0,8).map(p=>productCard(p,true)))}}
 
 async function applyProductGalleryImages(){try{const req=indexedDB.open("clothyfit-preview",2),db=await new Promise((r,j)=>{req.onsuccess=()=>r(req.result);req.onerror=()=>j(req.error)}),records=await new Promise((r,j)=>{const q=db.transaction("hero","readonly").objectStore("hero").getAll();q.onsuccess=()=>r(q.result);q.onerror=()=>j(q.error)});document.querySelectorAll(".arrival-product[data-product-id]").forEach(card=>{const id=card.dataset.productId,record=records.filter(x=>x.id.startsWith(`product-${id}-`)&&!x.id.endsWith("-video")).sort((a,b)=>a.id.localeCompare(b.id))[0];if(record){const url=URL.createObjectURL(record.blob);card.querySelector(".arrival-photo img")?.setAttribute("src",url)}})}catch{}}
 render();applyProductGalleryImages();document.addEventListener("clothyfit:products-updated",()=>{render();applyProductGalleryImages()});
 async function loadReels(){const track=document.getElementById("reelsTrack");if(!track)return;try{const req=indexedDB.open("clothyfit-preview",2),db=await new Promise((r,j)=>{req.onsuccess=()=>r(req.result);req.onerror=()=>j(req.error)}),records=await new Promise((r,j)=>{const q=db.transaction("hero","readonly").objectStore("hero").getAll();q.onsuccess=()=>r(q.result.filter(x=>/^style-video-\d+$/.test(x.id)).sort((a,b)=>Number(a.id.split("-").at(-1))-Number(b.id.split("-").at(-1))));q.onerror=()=>j(q.error)});if(!records.length)return;track.replaceChildren(...records.map((item,i)=>{const card=document.createElement("article");card.className="style-reel-card";const video=document.createElement("video");video.src=URL.createObjectURL(item.blob);video.muted=true;video.playsInline=true;video.loop=true;video.autoplay=true;const caption=document.createElement("span");caption.textContent=`CLOTHYFIT / STREET NOTE ${String(i+1).padStart(2,"0")}`;card.append(video,caption);return card}))}catch{}}

 loadReels();window.addEventListener("storage",e=>{if(e.key==="clothyfitStyleVideosUpdated")loadReels()});
})();
