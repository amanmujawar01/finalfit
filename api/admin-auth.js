const crypto = require("node:crypto");
const COOKIE = "finalfit_admin_session";
const TTL_SECONDS = 60 * 60 * 12;
function same(a, b) {
  const left = Buffer.from(String(a || ""));
  const right = Buffer.from(String(b || ""));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}
function token(exp) {
  const payload = String(exp);
  const signature = crypto.createHmac("sha256", process.env.FINALFIT_ADMIN_SESSION_SECRET).update(payload).digest("hex");
  return `${payload}.${signature}`;
}
function isValid(value) {
  if (!process.env.FINALFIT_ADMIN_SESSION_SECRET || !value) return false;
  const [exp, signature] = value.split(".");
  if (!exp || !signature || Number(exp) < Math.floor(Date.now() / 1000)) return false;
  const expected = crypto.createHmac("sha256", process.env.FINALFIT_ADMIN_SESSION_SECRET).update(exp).digest("hex");
  return same(signature, expected);
}
module.exports = function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!process.env.FINALFIT_ADMIN_USERNAME || !process.env.FINALFIT_ADMIN_PASSWORD || !process.env.FINALFIT_ADMIN_SESSION_SECRET) {
    return res.status(503).json({ authenticated: false, error: "Admin login is not configured on this deployment." });
  }
  const cookie = String(req.headers.cookie || "").split(";").map(x => x.trim()).find(x => x.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
  if (req.method === "GET") return res.status(200).json({ authenticated: isValid(cookie) });
  if (req.method === "DELETE") {
    res.setHeader("Set-Cookie", `${COOKIE}=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0`);
    return res.status(200).json({ authenticated: false });
  }
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed." });
  const body = req.body && typeof req.body === "object" ? req.body : {};
  if (!same(body.username, process.env.FINALFIT_ADMIN_USERNAME) || !same(body.password, process.env.FINALFIT_ADMIN_PASSWORD)) {
    return res.status(401).json({ authenticated: false, error: "Username or password is incorrect." });
  }
  const expiry = Math.floor(Date.now() / 1000) + TTL_SECONDS;
  res.setHeader("Set-Cookie", `${COOKIE}=${token(expiry)}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${TTL_SECONDS}`);
  return res.status(200).json({ authenticated: true });
};
