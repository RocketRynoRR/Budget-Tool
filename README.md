# Together Budget

A mobile-friendly budgeting web app for personal budgets, shared household budgets, and project budgets such as a granny flat build. It is designed to run as a static GitHub Pages site and connect to Supabase for authentication, storage, sharing, permissions, and realtime updates.

## What Is Included

- Responsive dashboard for income, expenses, savings, bills, budget health, and project progress
- Personal, shared household, and project budget modes
- Transactions with income, expense, transfer, savings, and project cost types
- Recurring bills, savings goals, CSV export, search, filters, dark mode, and delete confirmations
- Shared access screen with view-only, editor, and admin roles
- Login/Register page wired to Supabase Auth when configured
- Granny flat project category template
- Supabase schema with tables, indexes, triggers, and Row Level Security policies
- Demo-mode local storage so the app is usable before Supabase is connected

## Files

- `index.html` is the GitHub Pages entry point.
- `src/app.js` contains the UI, demo data, interactions, and Supabase insert hooks.
- `src/supabaseClient.js` stores Supabase configuration in browser local storage.
- `src/styles.css` contains the responsive visual system.
- `supabase/schema.sql` creates the production database and security policies.
- `supabase/granny-flat-template.sql` contains optional starter categories for a project budget.

## Run Locally

If Node is installed:

```bash
npm run serve
```

Then open `http://localhost:4173`.

Because this is a static app, you can also open `index.html` directly in a browser.

## Connect Supabase

1. Create a Supabase project.
2. Open the Supabase SQL editor and run `supabase/schema.sql`.
3. In Supabase Auth settings, enable email authentication.
4. Deploy the repository to GitHub Pages.
5. Open the app, go to `Settings`, and paste:
   - Supabase project URL
   - Supabase anon public key
6. Create users through Supabase Auth or the hosted app's `Login / Register` screen.

The current app includes the database connection and insert hooks, while demo-mode local state keeps the interface practical during setup. The schema is ready for full CRUD expansion against Supabase.

## GitHub Pages

This project is intentionally build-free. To host it:

1. Push the files to a GitHub repository.
2. Go to repository `Settings` → `Pages`.
3. Choose `Deploy from a branch`.
4. Select the default branch and root folder.
5. Save and open the Pages URL.

## Supabase Security Model

Budgets are private by default. A user can read a budget when they own it or have an active `budget_members` record. Editors and admins can modify budget data. Only owners and admins can manage sharing.

The key helper functions are:

- `is_budget_member(budget_id)`
- `can_edit_budget(budget_id)`
- `is_budget_admin(budget_id)`

These helpers are used by RLS policies on budgets, members, categories, transactions, recurring items, savings goals, suppliers, project items, notes, and attachments.

## Next Production Steps

- Replace remaining demo reads with Supabase queries.
- Add Supabase Storage for file uploads, or continue using attachment/link fields for simple records.
- Add invitation email delivery through Supabase Edge Functions if you want automatic email invites.
- Add automated tests once the final hosting and auth flow are selected.
