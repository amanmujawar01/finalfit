function allowedOrigin(req) {
  const origin = String(req.headers.origin || "");
  try {
    const parsed = new URL(origin);
    if (["localhost", "127.0.0.1"].includes(parsed.hostname)) return true;
    const production = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL || "finalfit-five.vercel.app";
    return parsed.host === production || parsed.host === "finalfit-five.vercel.app";
  } catch { return false; }
}
module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed." });
  if (!allowedOrigin(req)) return res.status(403).json({ error: "Activity request origin was not accepted." });
  const body = req.body && typeof req.body === "object" ? req.body : {};
  const action = String(body.action || "").slice(0, 40), name = String(body.productName || "").trim().slice(0, 160), productId = String(body.productId || "").slice(0, 100), guestId = String(body.guestId || "");
  if (!/^[0-9a-f-]{36}$/i.test(guestId) || !name || !productId || !["Added to cart", "Added to wishlist", "Removed from wishlist"].includes(action)) return res.status(400).json({ error: "Invalid activity record." });
  const base = String(process.env.SUPABASE_URL || "").replace(/\/+$/, ""), key = process.env.SUPABASE_SECRET_KEY;
  if (!base || !key) return res.status(503).json({ error: "Supabase server credentials are not configured." });
  try {
    const response = await fetch(`${base}/rest/v1/customer_activity`, { method: "POST", headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", Prefer: "return=minimal" }, body: JSON.stringify({ guest_id: guestId, action, product_id: productId, product_name: name, size: String(body.size || "").slice(0, 20), quantity: Math.min(20, Math.max(1, Number(body.quantity) || 1)) }) });
    if (!response.ok) throw new Error(`Supabase returned ${response.status}`);
    return res.status(201).json({ saved: true });
  } catch (error) {
    console.error("ClothyFit activity save failed", error.message);
    return res.status(503).json({ error: "Could not save customer activity." });
  }
};
