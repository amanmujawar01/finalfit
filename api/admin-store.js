const crypto = require("node:crypto");
const COOKIE = "finalfit_admin_session";
const allowedKey = (key) => key === "clothyfitAnnouncement" || key === "clothyfitCategories" || key === "clothyfitContact" || key === "clothyfitRto" || /^clothyfitProduct:[a-z0-9-]{1,80}$/i.test(key);
function authenticated(req) {
  const secret = process.env.FINALFIT_ADMIN_SESSION_SECRET;
  if (!secret) return false;
  const value = String(req.headers.cookie || "").split(";").map((part) => part.trim()).find((part) => part.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
  if (!value) return false;
  const [expiry, signature] = value.split(".");
  if (!expiry || !signature || Number(expiry) < Math.floor(Date.now() / 1000)) return false;
  const expected = crypto.createHmac("sha256", secret).update(expiry).digest("hex");
  const left = Buffer.from(signature);
  const right = Buffer.from(expected);
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}
async function supabaseRequest(path, options = {}) {
  const base = String(process.env.SUPABASE_URL || "").replace(/\/+$/, "");
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!base || !key) throw new Error("Supabase server credentials are not configured.");
  const response = await fetch(`${base}/rest/v1/${path}`, {
    ...options,
    headers: { apikey: key, "Content-Type": "application/json", ...(options.headers || {}) }
  });
  const body = await response.text();
  if (!response.ok) throw new Error(`Supabase returned ${response.status}: ${body.slice(0, 400)}`);
  return body ? JSON.parse(body) : null;
}
module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!authenticated(req)) return res.status(401).json({ error: "Admin sign-in is required." });
  try {
    if (req.method === "GET") {
      const rows = await supabaseRequest("store_settings?select=key,value&order=key.asc");
      return res.status(200).json({ settings: rows.filter((row) => allowedKey(row.key)) });
    }
    if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed." });
    const { key, value } = req.body && typeof req.body === "object" ? req.body : {};
    if (typeof key !== "string" || !allowedKey(key) || value === undefined) return res.status(400).json({ error: "Invalid store setting." });
    const payload = JSON.stringify(value);
    if (payload.length > 850000) return res.status(413).json({ error: "Setting is too large. Upload media to Supabase Storage instead." });
    const rows = await supabaseRequest("store_settings?on_conflict=key", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify({ key, value, updated_at: new Date().toISOString() })
    });
    return res.status(200).json({ saved: true, rows });
  } catch (error) {
    return res.status(503).json({ error: error.message || "Database request failed." });
  }
};
