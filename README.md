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


## Supabase backend starter

This project now includes `supabase/schema.sql`, `supabase-config.example.js`, and `supabase-client.js`. It is not connected to a live Supabase project yet. Create a Supabase project, run the SQL in its SQL Editor, copy the example config to `supabase-config.js`, and add your project URL plus the public anon key. Keep service-role/payment/SMS secrets server-side in Edge Function secrets. The frontend currently keeps cart/profile/order preview data in the browser; replacing those preview stores with authenticated database calls and adding trusted checkout/OTP Edge Functions is the next integration step. Admin panel is still a local preview and is not protected by Supabase Auth yet.

`supabase/schema.sql` creates catalogue, media, size-level inventory, profile, wishlist, cart, orders, order items, reviews and store settings with RLS. It expects an admin `app_metadata.role = admin` claim set from a trusted server.


## Vercel admin access

`vercel.json` names the planned Vercel project `finalfit` and maps `/finalfitadmin` to the admin page. The admin UI is gated by a Vercel Node function at `api/admin-auth.js`; configure `FINALFIT_ADMIN_USERNAME`, `FINALFIT_ADMIN_PASSWORD`, and a random `FINALFIT_ADMIN_SESSION_SECRET` in Vercel Project Settings before production deployment. The login cookie is HttpOnly, Secure, and SameSite=Strict. Local `file://` and localhost previews bypass this login so the owner can review the frontend locally.
