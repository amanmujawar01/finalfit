const crypto = require("node:crypto");
const catalogue = {
  henley:["Essential Henley",1499],"henley-olive":["Ribbed Henley / Olive",1599],"henley-cream":["Everyday Henley / Cream",1399],"henley-stripe":["Stripe Detail Henley",1699],"henley-black":["Heavyweight Henley / Black",1799],"henley-contrast":["Contrast Button Henley",1599],
  "waffle-knit":["Waffle-knit long sleeve",1799],"waffle-forest":["Waffle Crew / Forest",1899],"waffle-cream":["Soft Waffle / Ecru",1799],"waffle-charcoal":["Textured Waffle / Charcoal",1999],"waffle-cocoa":["Relaxed Waffle / Cocoa",1899],"waffle-oat":["Daily Waffle / Oat",1699],
  "baggy-denim":["Everyday baggy denim",2199],"baggy-indigo":["Wide-leg Denim / Indigo",2399],"baggy-grey":["Washed Grey Baggy",2299],"baggy-black":["Relaxed Black Denim",2499],"baggy-cargo":["Utility Pocket Baggy",2599],"baggy-light":["Light Wash Wide Leg",2299],
  "bonkers-charcoal":["Bonkers Relaxed Trouser",2499],"bonkers-olive":["Utility Bonkers / Olive",2699],"bonkers-black":["Wide Bonkers / Black",2599],"bonkers-tan":["Canvas Bonkers / Tan",2399],"bonkers-cargo":["Multi-pocket Bonkers",2799],"bonkers-stone":["Straight Bonkers / Stone",2499],
  "street-tee":["Relaxed street tee",1299],"tee-white":["Boxy Core Tee / White",1199],"tee-graphic":["Backprint Everyday Tee",1499],"tee-sand":["Heavy Cotton Tee / Sand",1399],"tee-forest":["Drop Shoulder Tee / Forest",1499],"tee-washed":["Vintage Wash Box Tee",1599]
};

function allowedOrigin(req) {
  const origin = String(req.headers.origin || "");
  if (!origin) return false;
  try {
    const parsed = new URL(origin);
    if (["localhost", "127.0.0.1"].includes(parsed.hostname)) return true;
    const production = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL || "finalfit-five.vercel.app";
    return parsed.host === production || parsed.host === "finalfit-five.vercel.app";
  } catch { return false; }
}

async function db(path, options = {}) {
  const base = String(process.env.SUPABASE_URL || "").replace(/\/+$/, "");
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!base || !key) throw new Error("Supabase server credentials are not configured on this deployment.");
  const response = await fetch(`${base}/rest/v1/${path}`, { ...options, headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", ...(options.headers || {}) } });
  const text = await response.text();
  if (!response.ok) throw new Error(`Database request failed (${response.status}).`);
  return text ? JSON.parse(text) : null;
}

function cleanText(value, max) { return String(value || "").trim().slice(0, max); }
function validOrder(body) {
  const customer = body?.customer || {};
  const items = body?.items;
  const mobile = cleanText(customer.mobile, 20).replace(/\D/g, "");
  if (!/^[0-9a-f-]{36}$/i.test(String(body?.guestId || "")) || !cleanText(customer.first, 80) || !cleanText(customer.last, 80) || mobile.length !== 10 || !cleanText(customer.address, 300) || !/^\d{6}$/.test(cleanText(customer.pin, 6)) || !cleanText(customer.state, 80)) return false;
  if (!Array.isArray(items) || !items.length || items.length > 30) return false;
  return items.every((item) => typeof item.id === "string" && catalogue[item.id] && cleanText(item.size, 20) && Number.isInteger(Number(item.quantity)) && Number(item.quantity) > 0 && Number(item.quantity) <= 20);
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed." });
  if (!allowedOrigin(req)) return res.status(403).json({ error: "Order request origin was not accepted." });
  const body = req.body && typeof req.body === "object" ? req.body : {};
  if (!validOrder(body)) return res.status(400).json({ error: "Please check delivery details and cart items." });
  const customer = { first: cleanText(body.customer.first, 80), last: cleanText(body.customer.last, 80), mobile: cleanText(body.customer.mobile, 20).replace(/\D/g, ""), email: cleanText(body.customer.email, 180), address: cleanText(body.customer.address, 300), pin: cleanText(body.customer.pin, 6), state: cleanText(body.customer.state, 80) };
  const guestId = String(body.guestId);
  let overrides = {};
  try {
    const keys = [...new Set(body.items.map((item) => `clothyfitProduct:${item.id}`))];
    const rows = await db(`store_settings?key=in.(${keys.map((key) => encodeURIComponent(key)).join(",")})&select=key,value`);
    overrides = Object.fromEntries((rows || []).map((row) => [row.key.slice("clothyfitProduct:".length), row.value]));
  } catch (error) { console.error("ClothyFit price overrides could not be loaded", error.message); }
  const items = body.items.map((item) => {
    const override = overrides[item.id] || {};
    const overridePrice = Number(String(override.price || "").replace(/[^\d.]/g, ""));
    return { id: item.id, name: cleanText(override.name || catalogue[item.id][0], 160), size: cleanText(item.size, 20), color: cleanText(item.color, 80), quantity: Number(item.quantity), price: overridePrice > 0 ? overridePrice : catalogue[item.id][1] };
  });
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const codFee = Math.min(9999, Math.max(0, Number(body.codFee) || 0));
  const orderNumber = `CF-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
  let order;
  try {
    await db("guest_customers?on_conflict=guest_id", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify({ guest_id: guestId, ...customer, updated_at: new Date().toISOString() }) });
    const inserted = await db("orders", { method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify({ order_number: orderNumber, customer_snapshot: { ...customer, guest_id: guestId, cod_fee: codFee }, subtotal, shipping: codFee, total: subtotal + codFee, payment_method: "COD", payment_status: "pending", order_status: "placed · awaiting confirmation" }) });
    order = inserted?.[0];
    if (!order?.id) throw new Error("The order was not returned by the database.");
    await db("order_items", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify(items.map((item) => ({ order_id: order.id, product_id: null, name_snapshot: item.name, size: item.size, color: item.color, quantity: item.quantity, unit_price: item.price }))) });
    return res.status(201).json({ order: { id: order.id, number: order.order_number, total: Number(order.total), status: order.order_status } });
  } catch (error) {
    if (order?.id) { try { await db(`orders?id=eq.${encodeURIComponent(order.id)}`, { method: "DELETE" }); } catch {} }
    console.error("ClothyFit order save failed", error.message);
    return res.status(503).json({ error: "Could not save the order to Supabase. Check the order table permissions and try again." });
  }
};
