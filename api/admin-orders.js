const crypto = require("node:crypto");
const COOKIE = "finalfit_admin_session";

function authenticated(req) {
  const secret = process.env.FINALFIT_ADMIN_SESSION_SECRET;
  const value = String(req.headers.cookie || "").split(";").map((part) => part.trim()).find((part) => part.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
  if (!secret || !value) return false;
  const [expiry, signature] = value.split(".");
  if (!expiry || !signature || Number(expiry) < Math.floor(Date.now() / 1000)) return false;
  const expected = crypto.createHmac("sha256", secret).update(expiry).digest("hex");
  const left = Buffer.from(signature), right = Buffer.from(expected);
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}
async function db(path, options = {}) {
  const base = String(process.env.SUPABASE_URL || "").replace(/\/+$/, ""), key = process.env.SUPABASE_SECRET_KEY;
  if (!base || !key) throw new Error("Supabase server credentials are not configured.");
  const response = await fetch(`${base}/rest/v1/${path}`, { ...options, headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", ...(options.headers || {}) } });
  const text = await response.text();
  if (!response.ok) throw new Error(`Database request failed (${response.status}).`);
  return text ? JSON.parse(text) : null;
}
module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!authenticated(req)) return res.status(401).json({ error: "Admin sign-in is required." });
  try {
    if (req.method === "GET") {
      const orders = await db("orders?select=*&order=created_at.desc&limit=500");
      const ids = (orders || []).map((order) => order.id);
      const items = ids.length ? await db(`order_items?select=*&order_id=in.(${ids.map(encodeURIComponent).join(",")})`) : [];
      const [customers, activity] = await Promise.all([db("guest_customers?select=*&order=updated_at.desc&limit=1000"), db("customer_activity?select=*&order=created_at.desc&limit=1000")]);
      return res.status(200).json({ customers, activity, orders: (orders || []).map((order) => ({ ...order, items: items.filter((item) => item.order_id === order.id) })) });
    }
    if (req.method !== "PATCH") return res.status(405).json({ error: "Method not allowed." });
    const guestId = String(req.body?.guestId || "");
    const orderId = String(req.body?.orderId || "");
    const customer = req.body?.customer || {};
    const mobile = String(customer.mobile || "").replace(/\D/g, "");
    if ((!guestId || !/^[0-9a-f-]{36}$/i.test(guestId)) && (!orderId || !/^[0-9a-f-]{36}$/i.test(orderId)) || !customer.first || !customer.last || mobile.length !== 10 || !customer.address || !/^\d{6}$/.test(String(customer.pin || "")) || !customer.state) return res.status(400).json({ error: "Check the customer name, mobile and delivery address." });
    const existing = guestId ? await db(`guest_customers?guest_id=eq.${encodeURIComponent(guestId)}&select=*`) : await db(`orders?id=eq.${encodeURIComponent(orderId)}&select=id,customer_snapshot`);
    if (!existing?.length) return res.status(404).json({ error: "Customer record not found." });
    const previousMobile = String(existing[0].mobile || existing[0].customer_snapshot?.mobile || "").replace(/\D/g, "");
    const safeCustomer = { first: String(customer.first).trim().slice(0, 80), last: String(customer.last).trim().slice(0, 80), mobile, email: String(customer.email || "").trim().slice(0, 180), address: String(customer.address).trim().slice(0, 300), pin: String(customer.pin).trim(), state: String(customer.state).trim().slice(0, 80), cod_fee: Number(existing[0].customer_snapshot?.cod_fee || 0) };
    const linkedGuestId = guestId || existing[0].customer_snapshot?.guest_id;
    if (linkedGuestId) await db(`guest_customers?guest_id=eq.${encodeURIComponent(linkedGuestId)}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ first: safeCustomer.first, last: safeCustomer.last, mobile, email: safeCustomer.email, address: safeCustomer.address, pin: safeCustomer.pin, state: safeCustomer.state, updated_at: new Date().toISOString() }) });
    const matching = linkedGuestId ? await db(`orders?customer_snapshot->>guest_id=eq.${encodeURIComponent(linkedGuestId)}&select=id,customer_snapshot`) : await db(`orders?customer_snapshot->>mobile=eq.${encodeURIComponent(previousMobile)}&select=id,customer_snapshot`);
    for (const record of matching || []) await db(`orders?id=eq.${encodeURIComponent(record.id)}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ customer_snapshot: { ...record.customer_snapshot, ...safeCustomer }, updated_at: new Date().toISOString() }) });
    return res.status(200).json({ saved: true, updatedOrders: matching?.length || 0 });
  } catch (error) {
    console.error("ClothyFit admin orders request failed", error.message);
    return res.status(503).json({ error: "Could not load or update Supabase orders." });
  }
};
