(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const safe = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const money = (value) => `₹${Number(value || 0).toLocaleString("en-IN")}`;
  const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key) || JSON.stringify(fallback)); } catch { return fallback; } };
  const view = $("#accountContent");
  if (!view) return;
  const getProduct = (id) => window.clothyfitCatalog?.products?.find((p) => p.id === id) || { id, name: id, price: 0, image: "assets/demo-streetwear-fit.jpg" };
  function state() { return window.clothyfitCommerce?.getState() || { cart: read("clothyfitCart", []), wishlist: read("clothyfitWishlist", []), profile: read("clothyfitGuestProfile", {}), orders: read("clothyfitOrders", []) }; }
  function render() {
    const mode = location.hash.slice(1) || "profile", s = state();
    $("#accountWishCount").textContent = String(s.wishlist.length);
    $("#accountOrderCount").textContent = String(s.orders.length);
    $("#accountCartCount").textContent = String(s.cart.reduce((n, item) => n + Number(item.quantity || 0), 0));
    document.querySelectorAll("[data-account-tab]").forEach((link) => link.classList.toggle("is-active", link.dataset.accountTab === mode));
    if (mode === "profile") renderProfile(s.profile || {});
    else if (mode === "wishlist") renderWishlist(s.wishlist);
    else if (mode === "orders") renderOrders(s.orders);
    else renderCart(s.cart);
  }
  function renderProfile(profile) {
    view.innerHTML = `<p class="eyebrow dark-eyebrow">YOUR DETAILS / GUEST ACCOUNT</p><h1>Your profile.</h1><p class="account-intro">Your saved details stay on this device for a faster guest checkout. SMS login can be connected with the authentication setup.</p><form id="accountProfileForm" class="profile-form account-profile-form"><div class="checkout-two"><label>First name<input name="first" value="${safe(profile.first)}" required></label><label>Last name<input name="last" value="${safe(profile.last)}" required></label></div><label>Mobile<input name="mobile" value="${safe(profile.mobile)}" inputmode="numeric" maxlength="10"></label><label>Email (optional)<input name="email" type="email" value="${safe(profile.email)}"></label><label>Address<input name="address" value="${safe(profile.address)}"></label><div class="checkout-two"><label>PIN code<input name="pin" value="${safe(profile.pin)}" inputmode="numeric" maxlength="6"></label><label>State<input name="state" value="${safe(profile.state)}"></label></div><button class="commerce-primary" type="submit">Save profile ↗</button><p class="account-feedback" role="status"></p></form>`;
    $("#accountProfileForm").onsubmit = async (event) => { event.preventDefault(); const value = Object.fromEntries(new FormData(event.currentTarget).entries()), feedback = $(".account-feedback"), button = $("#accountProfileForm button"); button.disabled = true; feedback.textContent = "Saving your profile…"; try { await window.clothyfitCommerce?.saveProfile(value); feedback.textContent = "Saved to this browser and Supabase."; } catch (error) { feedback.textContent = `${error.message} Your details are still saved in this browser.`; } finally { button.disabled = false; } };
  }
  function renderWishlist(ids) {
    view.innerHTML = `<p class="eyebrow dark-eyebrow">YOUR SAVED FITS</p><h1>Wishlist.</h1><p class="account-intro">Your saved pieces stay in this browser when you come back on this device.</p><div class="account-product-grid">${ids.length ? ids.map((id) => { const p = getProduct(id); return `<article class="account-product"><a href="product.html?id=${encodeURIComponent(id)}"><img src="${safe(p.image)}" alt="${safe(p.name)}"><span>${safe(p.category || "ClothyFit")}</span><h2>${safe(p.name)}</h2></a><p>${money(p.price)}</p><div class="account-product-actions"><a href="product.html?id=${encodeURIComponent(id)}">View details ↗</a><button type="button" data-remove-wish="${safe(id)}">Remove ♡</button></div></article>`; }).join("") : `<div class="account-empty"><span>♡</span><h2>Your wishlist is waiting.</h2><p>Tap a heart on a product to save it here.</p><a class="commerce-primary" href="index.html#new-arrival">Explore new arrivals ↗</a></div>`}</div>`;
    view.querySelectorAll("[data-remove-wish]").forEach((button) => button.onclick = () => { window.clothyfitCommerce?.removeWishlist(button.dataset.removeWish); render(); });
  }
  function renderCart(items) {
    view.innerHTML = `<p class="eyebrow dark-eyebrow">YOUR BAG / READY WHEN YOU ARE</p><h1>Your cart.</h1>${items.length ? `<div class="account-cart-list">${items.map((item, i) => `<article class="account-cart-line"><a href="product.html?id=${encodeURIComponent(item.id)}"><img src="${safe(item.image || getProduct(item.id).image)}" alt="${safe(item.name)}"></a><div><a href="product.html?id=${encodeURIComponent(item.id)}"><h2>${safe(item.name)}</h2></a><p>Size ${safe(item.size || "M")} · ${safe(item.color || "Default color")}</p><div class="cart-qty"><button type="button" data-qty="-1" data-index="${i}" aria-label="Decrease">−</button><span>${Number(item.quantity || 1)}</span><button type="button" data-qty="1" data-index="${i}" aria-label="Increase">+</button><b>${money(Number(item.price) * Number(item.quantity || 1))}</b></div></div><button class="cart-remove" data-remove-cart="${i}" type="button">Remove</button></article>`).join("")}</div><div class="account-cart-total"><span>Subtotal</span><b>${money(items.reduce((n, item) => n + Number(item.price) * Number(item.quantity || 1), 0))}</b></div><button class="commerce-primary account-checkout" id="accountCheckout" type="button">Buy now / checkout ↗</button>` : `<div class="account-empty"><span>▢</span><h2>Your cart is empty.</h2><p>Find a fit for your everyday rotation.</p><a class="commerce-primary" href="index.html#new-arrival">Shop new arrivals ↗</a></div>`}`;
    view.querySelectorAll("[data-qty]").forEach((button) => button.onclick = () => { window.clothyfitCommerce?.changeQty(Number(button.dataset.index), Number(button.dataset.qty)); render(); });
    view.querySelectorAll("[data-remove-cart]").forEach((button) => button.onclick = () => { window.clothyfitCommerce?.removeCartItem(Number(button.dataset.removeCart)); render(); });
    $("#accountCheckout")?.addEventListener("click", () => window.clothyfitCommerce?.checkout());
  }
  function renderOrders(orders) {
    view.innerHTML = `<p class="eyebrow dark-eyebrow">YOUR PURCHASES</p><h1>Orders.</h1><p class="account-intro">Orders placed from this browser appear here with their items and delivery status.</p>${orders.length ? `<div class="account-orders">${orders.map((order) => `<article class="account-order"><header><b>${safe(order.id)}</b><span>${new Date(order.createdAt).toLocaleDateString()}</span></header><p>${safe(order.status)} · ${safe(order.payment)} · ${money(order.total)}</p><div class="account-order-items">${(order.items || []).map((item) => `<a href="product.html?id=${encodeURIComponent(item.id)}"><img src="${safe(item.image || getProduct(item.id).image)}" alt="${safe(item.name)}"><span>${safe(item.name)} · ${safe(item.size || "M")} ×${Number(item.quantity || 1)}</span></a>`).join("")}</div><small>${safe(order.customer?.address || "")}${order.customer?.pin ? `, ${safe(order.customer.pin)}` : ""} ${safe(order.customer?.state || "")}</small></article>`).join("")}</div>` : `<div class="account-empty"><span>↗</span><h2>No orders yet.</h2><p>When you place an order, its details will show here.</p><a class="commerce-primary" href="index.html#new-arrival">Find your fit ↗</a></div>`}`;
  }
  window.addEventListener("hashchange", render);
  window.addEventListener("clothyfit:order-saved", render);
  window.addEventListener("storage", (event) => { if (["clothyfitCart", "clothyfitWishlist", "clothyfitGuestProfile", "clothyfitOrders"].includes(event.key)) render(); });
  render();
})();
