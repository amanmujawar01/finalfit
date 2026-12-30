(() => {
  const $ = (id) => document.getElementById(id);
  const escape = (value) => String(value ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
  const money = (value) => `₹${Number(value || 0).toLocaleString("en-IN")}`;
  let data = { customers: [], orders: [], activity: [] };
  async function load() {
    const button = $("refreshCustomerOrders");
    if (button) button.disabled = true;
    try {
      const response = await fetch("/api/admin-orders", { credentials: "same-origin", cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load Supabase customer data.");
      data = { customers: result.customers || [], orders: result.orders || [], activity: result.activity || [] };
      render();
    } catch (error) {
      if ($("adminCustomers")) $("adminCustomers").innerHTML = `<p class="category-admin-note">${escape(error.message)}. Run the customer data SQL file in Supabase if these tables are not created yet.</p>`;
      if ($("adminOrders")) $("adminOrders").innerHTML = `<p class="category-admin-note">${escape(error.message)}</p>`;
    } finally { if (button) button.disabled = false; }
  }
  function render() {
    $("customerSummary").innerHTML = `<span>${data.customers.length} saved customer${data.customers.length === 1 ? "" : "s"}</span><span>${data.orders.length} Supabase order${data.orders.length === 1 ? "" : "s"}</span><span>${data.activity.length} guest cart/wishlist events</span>`;
    $("adminCustomers").innerHTML = data.customers.length ? data.customers.map((customer) => {
      const phone = String(customer.mobile || "").replace(/\D/g, "");
      const waPhone = phone.length === 10 ? `91${phone}` : phone;
      const fullName = `${customer.first || ""} ${customer.last || ""}`.trim() || "Guest customer";
      return `<article class="admin-customer-card"><div class="admin-customer-top"><div><p class="eyebrow dark-eyebrow">CUSTOMER</p><h3>${escape(fullName)}</h3></div><a class="customer-whatsapp" href="https://wa.me/${escape(waPhone)}?text=${encodeURIComponent("Hi, this is ClothyFit. We are confirming your order.")}" target="_blank" rel="noopener" ${phone ? "" : "hidden"}>WhatsApp ↗</a></div><div class="admin-customer-details"><span><b>Mobile</b>${escape(customer.mobile || "—")}</span><span><b>Email</b>${escape(customer.email || "—")}</span><span><b>Address</b>${escape(customer.address || "—")}</span><span><b>PIN / State</b>${escape(customer.pin || "—")} · ${escape(customer.state || "—")}</span></div><details><summary>Edit customer details</summary><form class="admin-customer-edit" data-guest-id="${escape(customer.guest_id)}"><label>First name<input name="first" value="${escape(customer.first)}" required></label><label>Last name<input name="last" value="${escape(customer.last)}" required></label><label>Mobile<input name="mobile" value="${escape(customer.mobile)}" inputmode="numeric" maxlength="10" required></label><label>Email<input name="email" value="${escape(customer.email)}" type="email"></label><label class="wide">Address<input name="address" value="${escape(customer.address)}" required></label><label>PIN<input name="pin" value="${escape(customer.pin)}" inputmode="numeric" maxlength="6" required></label><label>State<input name="state" value="${escape(customer.state)}" required></label><button class="save-button" type="submit">Save customer ↗</button><span class="save-status" role="status"></span></form></details></article>`;
    }).join("") : '<p class="category-admin-note">No customer profiles saved yet. A guest profile is created when an order is placed.</p>';
    $("adminActivity").innerHTML = data.activity.length ? data.activity.slice(0, 60).map((item) => `<p>${new Date(item.created_at).toLocaleString()} · ${escape(item.action)} · ${escape(item.product_name)}${item.size ? ` · ${escape(item.size)}` : ""}${Number(item.quantity) > 1 ? ` ×${Number(item.quantity)}` : ""}</p>`).join("") : '<p>No Supabase activity yet.</p>';
    $("adminOrders").innerHTML = data.orders.length ? data.orders.map((order) => {
      const customer = order.customer_snapshot || {};
      const phone = String(customer.mobile || "").replace(/\D/g, ""), waPhone = phone.length === 10 ? `91${phone}` : phone;
      const items = (order.items || []).map((item) => {
        const photo = window.clothyfitCatalog?.products.find((product) => product.name === item.name_snapshot || product.id === item.product_id)?.image || "assets/demo-streetwear-fit.jpg";
        return `<div class="admin-order-item"><img src="${escape(photo)}" alt=""><small>${escape(item.name_snapshot)} (${escape(item.size)}) ×${Number(item.quantity)}</small></div>`;
      }).join("");
      return `<article class="admin-record"><div class="admin-order-head"><b>${escape(order.order_number)} · ${money(order.total)}</b><a class="customer-whatsapp" href="https://wa.me/${escape(waPhone)}?text=${encodeURIComponent(`Hi ${customer.first || ""}, this is ClothyFit confirming order ${order.order_number}.`)}" target="_blank" rel="noopener" ${phone ? "" : "hidden"}>WhatsApp customer ↗</a></div><span>${new Date(order.created_at).toLocaleString()} · ${escape(order.payment_method)} · ${escape(order.order_status)}</span><div class="admin-order-items">${items || "No items recorded"}</div><small>${escape(customer.first)} ${escape(customer.last)} · ${escape(customer.mobile)} · ${escape(customer.address)}, ${escape(customer.pin)} ${escape(customer.state)}</small></article>`;
    }).join("") : '<p class="category-admin-note">No Supabase orders yet. Place a COD order on the storefront to create a record here.</p>';
    document.querySelectorAll(".admin-customer-edit").forEach((form) => form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const status = form.querySelector(".save-status"), button = form.querySelector("button");
      const customer = Object.fromEntries(new FormData(form).entries());
      button.disabled = true; status.textContent = "Saving to Supabase…";
      try {
        const response = await fetch("/api/admin-orders", { method: "PATCH", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ guestId: form.dataset.guestId, customer }) });
        const result = await response.json(); if (!response.ok) throw new Error(result.error || "Save failed.");
        status.textContent = `Saved · ${result.updatedOrders} linked order(s) updated.`; await load();
      } catch (error) { status.textContent = error.message; } finally { button.disabled = false; }
    }));
  }
  function exportOrders(monthOnly) {
    const month = $("ordersMonth")?.value;
    const orders = data.orders.filter((order) => !monthOnly || !month || String(order.created_at).startsWith(month));
    const rows = [["Order","Date","Customer","Mobile","Address","PIN","State","Items","Total","Payment","Status"], ...orders.map((order) => { const c = order.customer_snapshot || {}; return [order.order_number, order.created_at, `${c.first || ""} ${c.last || ""}`, c.mobile, c.address, c.pin, c.state, (order.items || []).map((item) => `${item.name_snapshot} ${item.size} x${item.quantity}`).join("; "), order.total, order.payment_method, order.order_status]; })];
    const csv = rows.map((row) => row.map((value) => `"${String(value ?? "").replaceAll('"', '""')}"`).join(",")).join("\r\n");
    const anchor = document.createElement("a"); anchor.href = URL.createObjectURL(new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" })); anchor.download = `clothyfit-orders${monthOnly && month ? `-${month}` : ""}.csv`; anchor.click(); URL.revokeObjectURL(anchor.href);
  }
  $("refreshCustomerOrders")?.addEventListener("click", load);
  $("exportOrders")?.addEventListener("click", () => exportOrders(true));
  $("exportAllOrders")?.addEventListener("click", () => exportOrders(false));
  window.addEventListener("clothyfit:admin-ready", load);
})();
