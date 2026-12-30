# finalfit — ClothyFit storefront

This is the new frontend prototype, separate from the existing Flask storefront.

- Open `index.html` to view the storefront.
- Open `admin.html` to edit the announcement bar and preview it.
- Manage category names from the Admin page. The storefront shows rounded category cards with horizontal scrolling when the list exceeds the visible width.
- The prototype saves announcement settings in the current browser's local storage. In the backend phase, this will be replaced with server-side persistence.

The design direction is Option A: charcoal, off-white and neon lime streetwear. The announcement defaults to “Henley + waffle-knit fits are here.”

## Next implementation phases

Keep the following scope for the backend step; the current admin page is only a browser-local frontend preview.

### Admin-managed storefront content

- Announcement bar: message, link, enabled state and campaign timing.
- Categories: create, edit, reorder, publish or hide category cards.
- New arrivals: choose products and control their order and publish date.
- Products: details, variants, inventory, pricing, images and publish state.
- About and contact: edit public page copy and store contact details.
- Hero campaign: up to six images plus a GIF/video, with ordering and visibility controls.
- Optional click-through destination for each hero image; blank means it is not clickable.

### Backend data and admin views

- Supabase Auth for customer accounts and admin-only access.
- Customer profiles and account activity visible to authorized admins.
- Wishlist events with customer, product and timestamp.
- Cart events with customer/session, product, quantity and timestamp; current cart state and order conversion.
- Orders and inventory updates linked to customers and products.
- Server-side records and storage for content/media so changes sync across devices.

For signed-in users, wishlist and cart events can link to the customer profile. Guest activity should use an anonymous session until the visitor signs in or checks out. Do not store passwords or payment card details in admin activity views.


## Supabase setup

The Vercel API reads `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, and server-only `SUPABASE_SECRET_KEY`. The publishable key is returned to the browser by `/api/supabase-config`; the secret key is only used by the authenticated `/api/admin-store` route. Do not add the secret key to browser code or commit real `.env` values.

Run `supabase/schema.sql` in the Supabase SQL Editor. If you already ran the earlier schema, run `supabase/finalfit-store-settings-access.sql` too. The storefront checks that the `products` table is reachable. Admin changes to announcement, categories, contact, RTO and product text/settings are stored in `store_settings`. Customer profiles, cart/wishlist events, orders, product media uploads and payment records are not yet wired to Supabase; they remain preview/browser data until those flows are integrated.

For local static preview, copy `supabase-config.example.js` to `supabase-config.js` and fill only the project URL and publishable key. `.env.example` documents the Vercel variable names; it contains placeholders only.


## Vercel admin access

`vercel.json` maps `/finalfitadmin` to the admin page. The admin UI is gated by `api/admin-auth.js` with username and password; SMS OTP turns on when `FINALFIT_ADMIN_SMS_OTP_ENABLED=true`. Then add `MSG91_AUTHKEY`, `MSG91_TEMPLATE_ID`, and at least one of `FINALFIT_ADMIN_PHONE_1` / `FINALFIT_ADMIN_PHONE_2` in Vercel Project Settings. The MSG91 OTP template must contain `##OTP##`; phone values should include the country calling code. Admin sessions use HttpOnly, Secure, SameSite=Strict cookies. Local `file://` and localhost previews bypass the production login.
