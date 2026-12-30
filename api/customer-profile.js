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
  if (!allowedOrigin(req)) return res.status(403).json({ error: "Profile request origin was not accepted." });
  const guestId = String(req.body?.guestId || ""), customer = req.body?.customer || {};
  const first = String(customer.first || "").trim().slice(0, 80), last = String(customer.last || "").trim().slice(0, 80);
  const mobile = String(customer.mobile || "").replace(/\D/g, ""), email = String(customer.email || "").trim().slice(0, 180);
  const address = String(customer.address || "").trim().slice(0, 300), pin = String(customer.pin || "").trim(), state = String(customer.state || "").trim().slice(0, 80);
  if (!/^[0-9a-f-]{36}$/i.test(guestId) || !first || !last || (mobile && mobile.length !== 10) || (pin && !/^\d{6}$/.test(pin))) return res.status(400).json({ error: "Enter a first and last name and check the mobile and PIN code." });
  const base = String(process.env.SUPABASE_URL || "").replace(/\/+$/, ""), key = process.env.SUPABASE_SECRET_KEY;
  if (!base || !key) return res.status(503).json({ error: "Supabase server credentials are not configured." });
  try {
    const response = await fetch(`${base}/rest/v1/guest_customers?on_conflict=guest_id`, { method: "POST", headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify({ guest_id: guestId, first, last, mobile, email, address, pin, state, updated_at: new Date().toISOString() }) });
    if (!response.ok) throw new Error(`Supabase returned ${response.status}`);
    return res.status(200).json({ saved: true });
  } catch (error) {
    console.error("ClothyFit customer profile save failed", error.message);
    return res.status(503).json({ error: "Could not save this profile to Supabase." });
  }
};
