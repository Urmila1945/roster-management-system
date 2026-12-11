# Duty Board

Duty Board is a Next.js App Router application for support operations roster management.

## Database setup

1. Create a Supabase project.
2. Copy `.env.example` to `.env.local` and set the project URL, anon key, and service role key.
3. Apply `supabase/migrations/20261208000000_initial_schema.sql` in the Supabase SQL editor.
4. Apply `supabase/seed.sql` to load the fictional demo organizations and January 2027 holiday.

The service role key is server-only. Row-level security is enabled on all application tables; no public policies are created.

## Local development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Screens

- `/` and `/month`: month board
- `/today`: working people, uncovered work, and next-seven-day risk
- `/coverage`: assigned versus required staffing by brand process
- `/person`: person month calendar
- `/changes`: leave preview and ranked fixes
- `/fragile`: brands with fewer than two backups
- `/setup`: live master-data counts and add-brand server action
