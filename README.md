# Gemilang Inventory Suite

Responsive React + Vite inventory and transaction management application backed by Supabase PostgreSQL.

## Requirements

- Node.js 20.19+ (required by the current Vite release)
- A Supabase project

## Local setup

1. Install dependencies:

   ```sh
   npm install
   ```

2. Copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (or the Supabase publishable key). These values are public client credentials; never put a service-role key in the frontend.
3. Apply the database migrations in order: `202612170001_initial_schema.sql`, `202612170002_profile_name.sql`, `202612170003_remove_profile_name_rpc.sql`, `202612180001_owner_only_deletes.sql`, `202612210001_username_login.sql`, `202612210002_restrict_product_deletion.sql`, `202612210003_validate_product_and_category_names.sql`, `202612210004_staff_transaction_edit_window.sql`, then `202612210005_cancel_transactions.sql`. These migrations add usernames, enforce product and transaction rules, and add persistent transaction cancellation.
4. To change the displayed brand, replace `public/logo.svg` with your logo and keep the filename `logo.svg`. The same logo is used on the sidebar, login, and setup screens. For PNG/JPG, update the `/logo.svg` source in `src/components/BrandLogo.tsx` to the corresponding public path.
5. Apply the username migration from step 3 before deploying the function. Install and authenticate the Supabase CLI, then link it to the same project as `VITE_SUPABASE_URL`:

   ```sh
   supabase login
   supabase link --project-ref <project-ref>
   supabase functions deploy login-with-username --no-verify-jwt
   ```

   The function resolves usernames privately on the server and uses the existing email/password credentials with Supabase Auth; email addresses are not changed. If login reports that the function was not found, confirm the linked project matches `VITE_SUPABASE_URL` and deploy it there.
6. Create user accounts in Supabase Authentication. Existing profile usernames are initialized from the email local part; duplicate names get a unique suffix. For future accounts, set a unique `username` in the user's `raw_user_meta_data` when creating the user, or update `public.profiles.username` in the SQL Editor/Table Editor. Usernames must be 3–64 characters and contain lowercase letters, numbers, `.`, `_`, or `-`; they must start with a letter or number. New profiles without username metadata receive a generated `user_...` username. New profiles default to the `staff` role. To designate a trusted account as the owner, run this once in the SQL Editor:

   ```sql
   update public.profiles
   set role = 'owner'
   where id = (
     select id
     from auth.users
     where email = 'owner@example.com'
   );
   ```

   Replace the address with the intended account. Role changes are intentionally not available to users from the browser.
7. Start the development server:

   ```sh
   npm run dev
   ```

## Features

- Supabase Auth login with owner and staff access.
- Product and category CRUD with database constraints and RLS.
- Products already recorded in transactions cannot be deleted.
- Product and category names accept letters and spaces only; product codes accept digits only.
- Transaction create, edit, and delete operations use PostgreSQL functions so stock changes and transaction line items commit atomically.
- Staff can edit transactions only within 24 hours of creation; owners can edit older transactions.
- Cancelling a transaction restores stock and keeps its record in the cancelled transactions list.
- Owner-only inventory and sales report functions; report filters are applied to PDF and Excel exports.
- Responsive dashboard with current database statistics and sales chart.

## Mengubah nama yang tampil di dashboard

Dashboard membaca `full_name` langsung dari `public.profiles`. Untuk mengganti nama, buka **Supabase Dashboard → SQL Editor → New query**, jalankan query berikut setelah mengganti email dan nama:

```sql
update public.profiles as p
set full_name = 'Nama Tampilan Baru'
from auth.users as u
where p.id = u.id
  and lower(u.email) = lower('email@anda.com');
```

Pastikan hasil query menyatakan satu baris diperbarui, lalu muat ulang aplikasi. Alternatifnya, buka **Table Editor → public.profiles**, temukan baris dengan `id` pengguna yang sesuai, ubah kolom `full_name`, lalu simpan.

Mengubah `user_metadata` di **Authentication → Users** saja tidak mengubah nama dashboard, karena aplikasi menggunakan `public.profiles.full_name` sebagai sumber nama.

## Foto barang dari Google Drive

Tempel URL berbagi gambar pada kolom URL foto barang. Di Google Drive, pilih **Bagikan → Akses umum → Siapa saja yang memiliki link → Pelihat**. Aplikasi mengubah tautan berbagi Drive ke URL thumbnail untuk preview; tautan privat atau file non-gambar tidak dapat ditampilkan.

## Validation and deployment

- `npm run typecheck` checks the TypeScript application.
- `npm run build` type-checks and creates the production site in `dist`.
- In Vercel, import the project and add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` under Project Settings → Environment Variables. Deploy with the default Vite build command (`npm run build`) and output directory (`dist`).
- Add the deployed Vercel URL to Supabase Authentication → URL Configuration (Site URL and allowed redirect URLs).

The migration creates no sample inventory or transaction data.
