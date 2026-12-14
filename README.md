# Academy Test Session Management System

A white-label web portal for academies to publish their **test schedule and syllabus**.
Students sign in to see today's, upcoming and completed tests, grouped by phase, with progress bars.
Admins manage tests, phases, subjects, classes and student accounts.

Built with **Next.js 16 (App Router) · TypeScript (strict) · Tailwind CSS v4 · Supabase (Postgres, Auth, RLS, Realtime) · Zod**, deployable to **Vercel**.

---

## Features

**Everyone**
- One shared sign-in page (`/login`). Students go to `/dashboard`, admins to `/admin`.
- Forgot/reset password by email, sign out, and a forced password change after a temporary password.
- There is no public sign-up: admins create every account.

**Students (read-only)**
- Today / Upcoming / Completed tabs with counts, a "next test" banner, and full syllabus on every card.
- Tests are grouped by phase (Phase 1, Phase 2 …, 1st Half, 2nd Half, Full Book). You can filter by phase, and each phase shows a progress bar (done / total).
- A test detail page shows date, time, duration, marks, phase, syllabus and instructions.
- Status is computed in **Asia/Karachi** time:
  - **Upcoming:** the test date is in the future.
  - **Today:** the test is today, until 2 hours after its start time.
  - **Done:** the date has passed, or 2 hours have passed since today's start time.

  An admin can override the status with Done, Cancelled or Postponed, plus an optional note.
- Pages update live when an admin changes something (Supabase Realtime), and also refresh on tab focus and every 5 minutes.
- Urdu syllabus text renders right-to-left in a Nastaliq font.
- **Results:** a card per phase with percentage and grade, and a result card per phase showing subject marks, grade, class position and pass/fail. The card can be downloaded as a PDF or printed.

**Admins**
- Overview: today's tests, the next 7 days, session progress and active students.
- Tests: full create, edit and delete; filter by class, phase, subject or status; search; pagination; inline status override.
- Syllabus editor: one topic per line, with a live preview.
- Create, edit and delete phases, subjects and classes (batches). Anything still in use can't be deleted.
- Students:
  - Create an account with a temporary password or an email invite.
  - Edit details and class, deactivate or reactivate, and reset passwords.
  - Promote staff to admin.
- Results:
  - A marks grid for one class and phase that you can edit like a spreadsheet (number, `A` for absent, empty for not taken), with class average, pass count and top student.
  - Class lists: students who get results, with or without a login. Linking a login lets that student see their own results.
  - Any student's result card, as a PDF download or a print.
- Confirmation dialogs for destructive actions and toast notifications for every result.

**Security**
- Roles live in `profiles.role` and are enforced in **three places**:
  - `src/proxy.ts` reads the role from the database on every request.
  - Server code repeats the check (`requireAdmin()` / `assertAdmin()`).
  - **Row Level Security** in Postgres has the final say.
- The role and class come only from Supabase `app_metadata`, which users cannot change themselves.
- `SUPABASE_SERVICE_ROLE_KEY` is used only in `server-only` modules. Importing them from client code fails the build.
- Every input is validated with Zod.
- Login is rate limited by a Postgres-backed limiter (5 attempts per account+IP and 30 per IP, per 15 minutes).
- Security headers are set (HSTS, X-Frame-Options and others), and authenticated pages are sent with `Cache-Control: private, no-store`.
- Error messages are generic, and logs never contain passwords or form values.
- At least one active admin always remains (enforced by a database trigger).

---

## Project structure

```
src/
  app/
    (auth)/            login, forgot-password, reset-password + server actions
    (student)/         dashboard, tests/[id]   (student layout + guards)
    admin/             overview, tests, phases, subjects, classes, students + actions/
    auth/callback/     handles email links (password reset, invites)
    error.tsx, global-error.tsx, not-found.tsx, icon.tsx, manifest.ts, robots.ts
  components/          UI primitives (ui/), admin widgets (admin/), shared cards
  config/brand.ts      ← white-label settings (read from env)
  lib/
    auth/              guards.ts (route rules), session.ts (requireAdmin/requireStudent)
    data/              server-side queries
    supabase/          browser, server and service-role clients
    validation/        Zod schemas
    status.ts          status computation (Asia/Karachi)
    rate-limit.ts      login rate limiting
  proxy.ts             session refresh + role-based redirects (Next 16 "middleware")
supabase/
  migrations/          schema, RLS, realtime, syllabus function (run in order)
  seed.sql             Class 9 & Class 10 2026-27 session from the syllabus sheets
  bootstrap_admin.sql  makes your first admin
  tests/rls_smoke_test.sql   optional RLS check to run in Supabase
tests/                 Vitest: status, guards, dashboard, validation, RLS (embedded Postgres)
```

---

## 1. Local setup

Prerequisites: **Node.js 20.9 or newer** (22 LTS recommended) and npm.

```bash
npm install
cp .env.example .env.local      # Windows PowerShell: Copy-Item .env.example .env.local
                                # then fill in the values (see section 3)
npm run dev                     # http://localhost:3000
```

Useful scripts:

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run lint` | ESLint (zero warnings allowed) |
| `npm run typecheck` | Generate route types and run `tsc --noEmit` |
| `npm test` | Unit tests, plus RLS tests that run the real migrations on embedded Postgres |
| `npm run build` | Production build |
| `npm run check` | All of the above |

---

## 2. Supabase setup

1. Create a project at [supabase.com](https://supabase.com). Pick a region close to Pakistan, such as Mumbai (`ap-south-1`) or Singapore.
2. Open **SQL Editor → New query** and run these files **in this order**, pasting and running each one:
   1. `supabase/migrations/20261212000100_schema.sql`
   2. `supabase/migrations/20261212000200_auth_and_rls.sql`
   3. `supabase/migrations/20261212000300_realtime.sql`
   4. `supabase/migrations/20261212000400_syllabus_function.sql`
   5. `supabase/migrations/20261213000500_results.sql`
   5. `supabase/seed.sql`: sample data for Class 9 and Class 10 (176 tests). Skip this for a client who starts empty.
   6. *(Optional)* `supabase/tests/rls_smoke_test.sql`. It should print `RLS smoke test passed` and changes nothing.

   If you use the Supabase CLI instead: run `supabase link`, then `supabase db push`, then run `seed.sql`.
3. **Authentication → Sign In / Providers → Email**:
   - Turn **off** "Allow new users to sign up". Admins create every account.
   - Keep "Confirm email" on. Accounts created by admins are pre-confirmed.
4. **Authentication → URL Configuration**:
   - **Site URL**: your production URL, e.g. `https://tests.your-academy.com` (`http://localhost:3000` while developing).
   - **Redirect URLs**: add `http://localhost:3000/**` and `https://<your-domain>/**`.
5. **Authentication → Emails → Templates**. These make email links work on any device:
   - **Reset Password**, change the link to:
     ```html
     <a href="{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=recovery&next=/reset-password">Reset your password</a>
     ```
   - **Invite user**, change the link to:
     ```html
     <a href="{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=invite&next=/reset-password">Accept the invite and set your password</a>
     ```
   - Edit the wording and subject lines to use the academy's name.
6. **Recommended for production:** under **Authentication → Emails → SMTP Settings**, set up custom SMTP (e.g. Resend, Brevo, SES). Supabase's built-in mailer allows only a few emails per hour.

### Create the first admin

1. **Authentication → Users → Add user → Create new user**: enter the admin's email and a strong password, and tick **Auto Confirm User**.
2. Open `supabase/bootstrap_admin.sql` and replace `admin@your-academy.com` with that email.
3. Run it in the SQL Editor. You should see `User … is now an admin`.
4. Sign in at `/login`. You land on `/admin`. Create all other students and admins from **Admin → Students**.

---

## 3. Environment variables

Find these in Supabase under **Project Settings → API Keys** (or **Data API** for the URL). Never commit real values.

| Variable | Required | Where it's used | Value |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | ✅ | browser + server | Project URL, `https://<ref>.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | ✅ | browser + server | **anon / publishable** key (safe to expose; RLS protects data) |
| `SUPABASE_SERVICE_ROLE_KEY` | ✅ | **server only** | **service_role / secret** key: creating accounts, login rate limiting. Never add a `NEXT_PUBLIC_` prefix. |
| `NEXT_PUBLIC_SITE_URL` | ✅ | server | Public URL without a trailing slash, e.g. `https://tests.your-academy.com` |
| `NEXT_PUBLIC_ACADEMY_NAME` | – | branding | Full portal name (titles, header) |
| `NEXT_PUBLIC_ACADEMY_ORG_NAME` | – | branding | Academy name on result cards; defaults to the portal name without "Test Portal" |
| `NEXT_PUBLIC_ACADEMY_SHORT_NAME` | – | branding | Short name (mobile header, favicon letter) |
| `NEXT_PUBLIC_ACADEMY_TAGLINE` | – | branding | Login page tagline |
| `NEXT_PUBLIC_ACADEMY_LOGO_URL` | – | branding | `/logo.svg` (file in `public/`) or an `https://` URL |
| `NEXT_PUBLIC_PRIMARY_COLOR` | – | branding | Hex color, e.g. `#0f766e` |
| `NEXT_PUBLIC_SUPPORT_EMAIL` | – | branding | Shown in the student footer |

Both key formats work: the legacy `anon` / `service_role` JWT keys and the newer `sb_publishable_…` / `sb_secret_…` keys.

---

## 4. Deploying to Vercel

1. Push this repository to GitHub.
2. On [vercel.com](https://vercel.com), choose **Add New → Project**, import the repo, and keep the defaults (Framework: Next.js, Build: `npm run build`).
3. Under **Environment Variables**, add every variable from section 3 for **Production** (and Preview if you use it).
   - Set `NEXT_PUBLIC_SITE_URL` to the production domain.
4. Click **Deploy**. When it finishes, add your custom domain under **Settings → Domains**.
5. In Supabase, update the **Site URL** and **Redirect URLs** (section 2, step 4) to the final domain.
6. Smoke test:
   - Sign in as admin and create a test student.
   - Sign in as that student in a private window.
   - Edit a test as admin and watch the student page update.

`NEXT_PUBLIC_*` values are baked in at build time. **Redeploy after changing them.**

---

## 5. Rebranding for a new client

Change the branding env vars (name, short name, tagline, logo, primary color, support email) in Vercel and redeploy. No code changes are needed:
- The favicon, app icon and PWA manifest are generated from the brand color and initial.
- To use a custom logo, put it in `public/` and set `NEXT_PUBLIC_ACADEMY_LOGO_URL`.
- The default text lives in `src/config/brand.ts`.

Each client should get **their own Supabase project and Vercel project**: the system is single-tenant.

---

## 6. How the data works

| Table | Purpose |
|---|---|
| `batches` | Classes (Class 9, Class 10…). A student belongs to one class. |
| `profiles` | One row per user: name, role (`student` / `admin`), class, roll no., active flag. Created automatically by a trigger on `auth.users`. |
| `phases` | Phase 1…8, 1st Half, 2nd Half, Full Book (ordered by `sort_order`). |
| `subjects` | Subjects with a display color. |
| `tests` | Date, time, duration, marks, instructions, phase, subject, class (`NULL` = every class) and an optional status override. |
| `syllabus_topics` | Ordered syllabus lines per test. |
| `students` | Class lists for results. A row can exist before the student has a login; `profile_id` links it to one. |
| `marks` | One row per student per test: obtained marks or absent. |
| `login_attempts` | Hashed rate-limit keys (no emails or IPs stored). |

**What RLS allows:**
- Students can **only read**: their own profile and class, phases and subjects, and tests (and syllabus) for their class or for all classes.
- Deactivated users see nothing.
- Students read only **their own** class-list row and marks. Class position comes from `phase_position()`, which returns their rank without revealing anyone else's marks.
- Only admins can insert, update or delete. The PGlite tests in `tests/rls.test.ts` cover these rules.

### About the seed data

`supabase/seed.sql` transcribes the two source spreadsheets ("test session class 9" and "class 10 test session"):
- Dates run from 26 Oct 2026 to 26 Feb 2027.
- The sheets don't include times or marks, so every test uses **4:00 PM, 60 minutes, 30 marks**. Change these per test in the admin panel.
- Rows with an empty syllabus show "Syllabus to be announced", e.g. Maths from Phase 6 onwards.
- The sheet's "Comp/Bio" column becomes one subject, "Computer / Biology".
- Urdu syllabus text was transcribed by hand from the sheets. Please proof-read it in the admin panel before going live.

---

## 7. Known limitations

- **Single tenant:** one academy per Supabase project. Use separate projects per client.
- **Email delivery:** password reset and invite emails depend on Supabase email settings. Configure custom SMTP for production volumes.
- **Deactivating a user** bans them in Supabase Auth immediately, and RLS blocks their data at once. A browser tab that is already open keeps its rendered page until the next request.
- **Status times:** status uses Asia/Karachi time (`APP_TIMEZONE` in `src/config/brand.ts`). Test times are entered as local Pakistan time.
- **Rate limiting** fails open: if the database check errors, sign-in continues (Supabase Auth's own limits still apply). Logs show `[rate-limit]` when this happens.
- **Result rules:** absent counts as 0 out of the test's total; an empty cell (subject not taken) is left out of the total. Pass mark is 33%; grades are A+ 80, A 70, B 60, C 50, D 40, E 33, F below. Change them in `src/lib/results.ts` (and `phase_position()` for the absent rule).
- **PDF fonts:** the downloaded PDF uses standard fonts, so non-Latin characters in names show as `?`. Printing from the browser shows them correctly.
- **Real marks are not in git:** imports with student names and marks go in `supabase/private/`, which is git-ignored.
