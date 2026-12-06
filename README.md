# Charm · Mix vòng

A mobile-only web app for a charm bracelet shop. Customers design a bracelet on their phone (cord + charms + beads), save it to a cart on the device or as an image, and bring it to the shop. Staff measure the wrist and make the bracelet. There is no online ordering or payment.

The interface is in Vietnamese.

## Features

**Customer page (`/`)**
- Bracelet preview in two views: **Tròn** (round, as worn) and **Ngang** (laid flat, scrolls horizontally).
- Cord picker (Dây cước, khoá bấm / khoá nhấn) and a **Có dây** toggle to buy charms only.
- Tap a charm or bead to add it. Tap a piece on the bracelet to select it, then use ‹ › to select the neighbor, ⇠ ⇢ to move it one step, or drag it to reorder.
- Random mix, undo / redo, clear all (with confirmation).
- Catalog tabs **Vòng / Charm / Hạt** with groups, search and "Mới" badges. Sold-out and hidden items are not shown.
- Cart stored on the device (no account). Each bracelet can be edited, saved as an image or removed.
- **Đưa nhân viên xem**: full-screen view for staff with item codes, quantities and totals.
- **Lưu ảnh**: PNG with shop info, the bracelet, the item list and the total.
- Share link (`?m=...`) that reopens the exact design.

**Admin (`/admin`)**
- Email + password login. Only emails listed as staff can get in.
- Manage cords, charms and beads: photos (resized on upload), price, width in mm, hanging / new / sold out / hidden.
- Reorder and rename groups.
- Shop info (name, address, map link, social links) — owner only.
- Staff list — owner only.

## Tech stack

- Vite + React + TypeScript, Zustand for state
- Supabase (Postgres, Storage, Auth) for the catalog, product photos and admin login
- Vercel for hosting

Without Supabase settings, the customer page falls back to the local sample catalog in `src/data/punpun.ts`.

## Getting started

Requires **Node 22** (see `.nvmrc`) and Yarn 1.

~~~bash
nvm use
yarn install
cp .env.example .env   # then fill in the values
yarn dev               # http://localhost:5173, also reachable on your LAN
~~~

| Command | What it does |
|---|---|
| `yarn dev` | Start the dev server |
| `yarn build` | Typecheck and build to `dist/` |
| `yarn preview` | Serve the production build |
| `yarn typecheck` | TypeScript check only |

## Environment variables

| Variable | Where it is used |
|---|---|
| `VITE_SUPABASE_URL` | App (browser) and seed script |
| `VITE_SUPABASE_ANON_KEY` | App (browser) — anon / publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | Seed script only, on your machine. **Never** add it to Vercel or commit it |
| `OWNER_EMAIL` | Seed script: email that becomes the shop owner in Admin |

`.env` is git-ignored.

## Supabase setup

1. Create a Supabase project.
2. Open **SQL Editor**, paste `supabase/schema.sql` and run it. It creates the tables, row-level security (public read, staff write, owner-only shop info and staff list) and the public `products` storage bucket. It is safe to run again.
3. Recommended: **Authentication → Sign In / Providers → Email**, turn off **Confirm email** (the free plan limits outgoing emails).
4. After deploying, set **Authentication → URL Configuration → Site URL** to your Vercel URL so password-reset emails link to the live site.
5. Optional: load the sample catalog and photos:

   ~~~bash
   node --env-file=.env scripts/seed-supabase.mjs
   ~~~

   This uploads images from `public/punpun/` and upserts all rows, so it can be re-run safely. It also adds `OWNER_EMAIL` as owner.
6. The owner opens `/admin`, chooses **Tạo tài khoản** with that email and sets a password. Staff are added in the **Nhân viên** tab and sign up the same way.

## Deploy (Vercel)

The repo is connected to Vercel; every push to `main` deploys to production.

- Framework: Vite (build `yarn build`, output `dist`)
- Environment variables: only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`
- `vercel.json` rewrites `/admin` to the SPA

On the Vercel free plan, private repos only auto-deploy when the commit author email belongs to the connected GitHub account.

## Project structure

~~~text
src/
  App.tsx                 customer page
  main.tsx                routes / and /admin (admin is lazy-loaded)
  store.ts                current bracelet: pieces, selection, undo/redo
  cart.ts                 cart saved in localStorage
  catalog.ts              lookups, totals, item list, share-link encoding
  data/
    catalogStore.ts       loads the catalog from Supabase (cached on device)
    punpun.ts             sample catalog (generated)
    sample.ts             bracelet size constants
  components/
    Bracelet.tsx          SVG bracelet: round + flat views, drag to reorder
    Stage.tsx             mix area and tool row
    Catalog.tsx           tabs, groups, search, product grid
    CartSheet.tsx, StaffView.tsx, ImagePreview.tsx, ConfirmDialog.tsx
  lib/
    exportImage.ts        renders the PNG
    share.ts              share link
  admin/                  admin pages
supabase/schema.sql       database, policies and storage
scripts/
  import-punpun.mjs       builds the sample catalog and downloads its images
  seed-supabase.mjs       uploads the sample catalog to Supabase
~~~

## Note on sample data

The sample catalog and photos were taken from punpuncharm.app as development placeholders and include licensed characters (Sanrio, Disney). `public/punpun/` is git-ignored. Replace the products and photos with the shop's own in Admin before sharing the site with customers.
