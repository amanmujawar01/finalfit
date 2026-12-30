const crypto = require("node:crypto");
const COOKIE = "finalfit_admin_session";
const OTP_COOKIE = "finalfit_admin_otp";
const SESSION_TTL = 60 * 60 * 12;
const OTP_TTL = 5 * 60;
function same(a, b) {
  const left = Buffer.from(String(a || ""));
  const right = Buffer.from(String(b || ""));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}
function signature(payload) { return crypto.createHmac("sha256", process.env.FINALFIT_ADMIN_SESSION_SECRET).update(payload).digest("hex"); }
function cookieValue(req, name) {
  return String(req.headers.cookie || "").split(";").map((part) => part.trim()).find((part) => part.startsWith(`${name}=`))?.slice(name.length + 1) || "";
}
function isSession(value) {
  if (!process.env.FINALFIT_ADMIN_SESSION_SECRET || !value) return false;
  const [expiry, sig] = value.split(".");
  return !!expiry && !!sig && Number(expiry) >= Math.floor(Date.now() / 1000) && same(sig, signature(expiry));
}
function makeSession(res) {
  const expiry = Math.floor(Date.now() / 1000) + SESSION_TTL;
  res.setHeader("Set-Cookie", `${COOKIE}=${expiry}.${signature(String(expiry))}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${SESSION_TTL}`);
}
function sessionCookie() {
  const expiry = Math.floor(Date.now() / 1000) + SESSION_TTL;
  return `${COOKIE}=${expiry}.${signature(String(expiry))}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${SESSION_TTL}`;
}
function challenge(expiry, phones, attempts) {
  const payload = Buffer.from(JSON.stringify({ expiry, phones, attempts })).toString("base64url");
  return `${payload}.${signature(payload)}`;
}
function readChallenge(value) {
  try {
    const [payload, sig] = value.split(".");
    if (!payload || !sig || !same(sig, signature(payload))) return null;
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!Array.isArray(data.phones) || Number(data.expiry) < Math.floor(Date.now() / 1000) || Number(data.attempts) < 1) return null;
    return data;
  } catch { return null; }
}
function normalPhone(value) { return String(value || "").replace(/[^\d]/g, ""); }
function mask(phone) { return `••••${phone.slice(-2)}`; }
async function sendOtp(phone, otp) {
  const query = new URLSearchParams({ template_id: process.env.MSG91_TEMPLATE_ID, mobile: phone, otp, otp_length: "6", otp_expiry: "5", unicode: "0" });
  const response = await fetch(`https://control.msg91.com/api/v5/otp?${query}`, { method: "POST", headers: { authkey: process.env.MSG91_AUTHKEY, "Content-Type": "application/json" }, body: "{}" });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || result.type !== "success") throw new Error("SMS provider could not send the admin code. Check MSG91 key, template and phone configuration.");
}
async function verifyOtp(phone, otp) {
  const query = new URLSearchParams({ otp, mobile: phone });
  const response = await fetch(`https://control.msg91.com/api/v5/otp/verify?${query}`, { headers: { authkey: process.env.MSG91_AUTHKEY } });
  const result = await response.json().catch(() => ({}));
  return response.ok && result.type === "success";
}
module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!process.env.FINALFIT_ADMIN_USERNAME || !process.env.FINALFIT_ADMIN_PASSWORD || !process.env.FINALFIT_ADMIN_SESSION_SECRET) {
    return res.status(503).json({ authenticated: false, error: "Admin login is not configured on this deployment." });
  }
  const session = cookieValue(req, COOKIE);
  if (req.method === "GET") return res.status(200).json({ authenticated: isSession(session) });
  if (req.method === "DELETE") {
    res.setHeader("Set-Cookie", [`${COOKIE}=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0`, `${OTP_COOKIE}=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0`]);
    return res.status(200).json({ authenticated: false });
  }
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed." });
  const body = req.body && typeof req.body === "object" ? req.body : {};
  if (typeof body.otp === "string") {
    const data = readChallenge(cookieValue(req, OTP_COOKIE));
    if (!data) return res.status(401).json({ error: "Your code expired. Sign in again to request a new code." });
    if (!/^\d{6}$/.test(body.otp)) return res.status(400).json({ error: "Enter the six-digit SMS code." });
    let verified = false;
    for (const phone of data.phones) {
      try { if (await verifyOtp(phone, body.otp)) { verified = true; break; } } catch {}
    }
    if (!verified) {
      const attempts = Number(data.attempts) - 1;
      if (attempts > 0) res.setHeader("Set-Cookie", `${OTP_COOKIE}=${challenge(data.expiry, data.phones, attempts)}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${Math.max(1, data.expiry - Math.floor(Date.now() / 1000))}`);
      else res.setHeader("Set-Cookie", `${OTP_COOKIE}=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0`);
      return res.status(401).json({ error: attempts > 0 ? `Code not accepted. ${attempts} attempts left.` : "Too many attempts. Sign in again to request another code." });
    }
    res.setHeader("Set-Cookie", [`${OTP_COOKIE}=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0`, sessionCookie()]);
    return res.status(200).json({ authenticated: true });
  }
  if (!same(body.username, process.env.FINALFIT_ADMIN_USERNAME) || !same(body.password, process.env.FINALFIT_ADMIN_PASSWORD)) {
    return res.status(401).json({ authenticated: false, error: "Username or password is incorrect." });
  }
  if (String(process.env.FINALFIT_ADMIN_SMS_OTP_ENABLED || "").toLowerCase() !== "true") {
    makeSession(res);
    return res.status(200).json({ authenticated: true, otpConfigured: false });
  }
  if (!process.env.MSG91_AUTHKEY || !process.env.MSG91_TEMPLATE_ID) return res.status(503).json({ error: "Admin SMS is enabled but MSG91_AUTHKEY or MSG91_TEMPLATE_ID is missing in Vercel." });
  const phones = [process.env.FINALFIT_ADMIN_PHONE_1, process.env.FINALFIT_ADMIN_PHONE_2].map(normalPhone).filter((phone, index, all) => phone.length >= 8 && phone.length <= 15 && all.indexOf(phone) === index);
  if (!phones.length) return res.status(503).json({ error: "Add at least one FINALFIT_ADMIN_PHONE_1 or FINALFIT_ADMIN_PHONE_2 in Vercel." });
  const otp = String(crypto.randomInt(100000, 1000000));
  try {
    await Promise.all(phones.map((phone) => sendOtp(phone, otp)));
    const expiry = Math.floor(Date.now() / 1000) + OTP_TTL;
    res.setHeader("Set-Cookie", `${OTP_COOKIE}=${challenge(expiry, phones, 5)}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${OTP_TTL}`);
    return res.status(200).json({ otpRequired: true, destinations: phones.map(mask), expiresIn: OTP_TTL });
  } catch (error) {
    return res.status(502).json({ error: error.message || "Could not send SMS code." });
  }
};
