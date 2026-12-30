# finalfit — ClothyFit

ClothyFit storefront and private admin project.

- Storefront: `index.html`
- Admin: `/finalfitadmin` or `admin.html`
- Supabase schema: `supabase/schema.sql`
- Guest customer and order support: `supabase/finalfit-customer-orders.sql`

## Supabase records

The Vercel API uses `SUPABASE_URL` and the server-only `SUPABASE_SECRET_KEY`. The browser receives only `SUPABASE_PUBLISHABLE_KEY` through `/api/supabase-config`. Never expose the secret key in browser code or commit `.env` values.

Run the base schema once. Run `supabase/finalfit-store-settings-access.sql` if store settings permissions need repair, then run `supabase/finalfit-customer-orders.sql` for guest records and service-role access. Guest cart/wishlist events are stored in `customer_activity`; profiles saved at checkout are in `guest_customers`; COD orders and line items are in `orders` and `order_items`. Admin reads and edits those records through authenticated Vercel API routes.

Online payment and SMS checkout verification are not active. COD orders are saved with pending confirmation status. `.env` is ignored by Git and must also be configured in Vercel Project Settings for production APIs.

## Admin access

`vercel.json` maps `/finalfitadmin` to the admin page. Production login uses `FINALFIT_ADMIN_USERNAME`, `FINALFIT_ADMIN_PASSWORD`, and `FINALFIT_ADMIN_SESSION_SECRET`. SMS OTP additionally requires the MSG91 variables and a completed provider template/header setup.
