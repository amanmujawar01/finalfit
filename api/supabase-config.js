module.exports = function handler(_req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  const url = process.env.SUPABASE_URL || "";
  const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY || "";
  if (!url || !publishableKey) {
    return res.status(503).json({ error: "Supabase URL and publishable key are not configured." });
  }
  return res.status(200).json({ url, publishableKey });
};
