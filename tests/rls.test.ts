/**
 * Row Level Security tests.
 *
 * Runs the real migrations and seed against embedded Postgres (PGlite) with a
 * small Supabase stub (auth.users, auth.uid(), API roles), then checks what
 * each kind of user can read and write.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite, type Transaction } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const root = join(__dirname, "..");
const read = (path: string) => readFileSync(join(root, path), "utf8");

const ADMIN = "00000000-0000-4000-8000-000000000001";
const STUDENT_9 = "00000000-0000-4000-8000-000000000009";
const STUDENT_10 = "00000000-0000-4000-8000-000000000010";
const INACTIVE = "00000000-0000-4000-8000-000000000099";
const SNEAKY = "00000000-0000-4000-8000-000000000666";

let db: PGlite;
let class9Id: string;
let class10Id: string;

type Role = "anon" | "authenticated" | "service_role";

/** Run `fn` as an API role (and optionally a user) inside a rolled-back transaction. */
async function as<T>(
  role: Role,
  userId: string | null,
  fn: (tx: Transaction) => Promise<T>,
): Promise<T> {
  let result!: T;
  await db
    .transaction(async (tx) => {
      await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [userId ?? ""]);
      await tx.exec(`set local role ${role}`);
      result = await fn(tx);
      await tx.rollback();
    })
    .catch((error: unknown) => {
      // rollback() rejects the transaction promise; anything else is a real failure.
      if (!(error instanceof Error) || !/rollback/i.test(error.message)) throw error;
    });
  return result;
}

const count = async (tx: Transaction, sql: string, params: unknown[] = []) =>
  Number((await tx.query<{ n: number }>(`select count(*)::int as n from (${sql}) q`, params)).rows[0].n);

async function expectDenied(role: Role, userId: string | null, sql: string, params: unknown[] = []) {
  await expect(as(role, userId, (tx) => tx.query(sql, params))).rejects.toThrow(
    /permission denied|row-level security/i,
  );
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(read("tests/sql/supabase-stub.sql"));
  const migrations = readdirSync(join(root, "supabase/migrations")).filter((f) => f.endsWith(".sql")).sort();
  for (const file of migrations) await db.exec(read(`supabase/migrations/${file}`));
  await db.exec(read("supabase/seed.sql"));

  const batches = await db.query<{ id: string; name: string }>(`select id, name from public.batches`);
  class9Id = batches.rows.find((b) => b.name === "Class 9")!.id;
  class10Id = batches.rows.find((b) => b.name === "Class 10")!.id;

  const addUser = (id: string, email: string, app: object, user: object = {}) =>
    db.query(
      `insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values ($1, $2, $3, $4)`,
      [id, email, JSON.stringify(app), JSON.stringify(user)],
    );
  await addUser(ADMIN, "admin@example.com", { role: "admin" }, { full_name: "Admin" });
  await addUser(STUDENT_9, "s9@example.com", { batch_id: class9Id }, { full_name: "Student Nine" });
  await addUser(STUDENT_10, "s10@example.com", { batch_id: class10Id }, { full_name: "Student Ten" });
  await addUser(INACTIVE, "gone@example.com", { batch_id: class9Id });
  // Tries to self-promote through user-controlled metadata.
  await addUser(SNEAKY, "sneaky@example.com", {}, { full_name: "Sneaky", role: "admin" });
  await db.query(`update public.profiles set is_active = false where id = $1`, [INACTIVE]);
}, 60_000);

afterAll(async () => {
  await db?.close();
});

describe("test harness", () => {
  it("really switches role and user", async () => {
    const who = await as("authenticated", STUDENT_9, async (tx) =>
      (await tx.query<{ r: string; u: string }>(`select current_user as r, auth.uid()::text as u`)).rows[0],
    );
    expect(who).toEqual({ r: "authenticated", u: STUDENT_9 });
  });
});

describe("seed", () => {
  it("loads both classes from the syllabus sheets", async () => {
    const rows = await db.query<{ name: string; n: number }>(
      `select b.name, count(*)::int as n from public.tests t join public.batches b on b.id = t.batch_id group by b.name`,
    );
    const byName = Object.fromEntries(rows.rows.map((r) => [r.name, r.n]));
    expect(byName["Class 9"]).toBe(88);
    expect(byName["Class 10"]).toBe(88);
    expect(Number((await db.query<{ n: number }>(`select count(*)::int n from public.phases`)).rows[0].n)).toBe(11);
  });

  it("is safe to run twice", async () => {
    await db.exec(read("supabase/seed.sql"));
    const total = await db.query<{ n: number }>(`select count(*)::int as n from public.tests`);
    expect(total.rows[0].n).toBe(176);
  });
});

describe("profile trigger", () => {
  it("creates profiles with roles taken only from app_metadata", async () => {
    const rows = await db.query<{ id: string; role: string; batch_id: string | null; full_name: string }>(
      `select id, role, batch_id, full_name from public.profiles`,
    );
    const byId = Object.fromEntries(rows.rows.map((r) => [r.id, r]));
    expect(byId[ADMIN].role).toBe("admin");
    expect(byId[STUDENT_9]).toMatchObject({ role: "student", batch_id: class9Id, full_name: "Student Nine" });
    expect(byId[SNEAKY].role).toBe("student");
  });
});

describe("anonymous visitors", () => {
  it("cannot read any table", async () => {
    await expectDenied("anon", null, `select * from public.tests`);
    await expectDenied("anon", null, `select * from public.profiles`);
    await expectDenied("anon", null, `select * from public.syllabus_topics`);
  });
});

describe("students", () => {
  it("see only their own batch's tests", async () => {
    const [mine, others] = await as("authenticated", STUDENT_9, async (tx) => [
      await count(tx, `select 1 from public.tests where batch_id = $1`, [class9Id]),
      await count(tx, `select 1 from public.tests where batch_id = $1`, [class10Id]),
    ]);
    expect(mine).toBe(88);
    expect(others).toBe(0);
  });

  it("see tests assigned to all batches", async () => {
    await db.query(
      `insert into public.tests (phase_id, subject_id, test_date)
       select (select id from public.phases limit 1), (select id from public.subjects limit 1), '2027-03-01'`,
    );
    const seen = await as("authenticated", STUDENT_10, (tx) =>
      count(tx, `select 1 from public.tests where batch_id is null`),
    );
    expect(seen).toBe(1);
    await db.query(`delete from public.tests where batch_id is null`);
  });

  it("see syllabus topics only for visible tests", async () => {
    const leaked = await as("authenticated", STUDENT_9, (tx) =>
      count(
        tx,
        `select 1 from public.syllabus_topics s join public.tests t on t.id = s.test_id where t.batch_id = $1`,
        [class10Id],
      ),
    );
    const visible = await as("authenticated", STUDENT_9, (tx) => count(tx, `select 1 from public.syllabus_topics`));
    expect(leaked).toBe(0);
    expect(visible).toBeGreaterThan(0);
  });

  it("see only their own profile and batch", async () => {
    const [profiles, batches] = await as("authenticated", STUDENT_9, async (tx) => [
      await count(tx, `select 1 from public.profiles`),
      await count(tx, `select 1 from public.batches`),
    ]);
    expect(profiles).toBe(1);
    expect(batches).toBe(1);
  });

  it("cannot insert tests, phases, subjects or topics", async () => {
    await expectDenied(
      "authenticated",
      STUDENT_9,
      `insert into public.phases (name, sort_order) values ('Hacked', 99)`,
    );
    await expectDenied(
      "authenticated",
      STUDENT_9,
      `insert into public.subjects (name) values ('Hacked')`,
    );
    await expectDenied(
      "authenticated",
      STUDENT_9,
      `insert into public.tests (phase_id, subject_id, batch_id, test_date)
       select (select id from public.phases limit 1), (select id from public.subjects limit 1), $1, '2027-03-01'`,
      [class9Id],
    );
    await expectDenied(
      "authenticated",
      STUDENT_9,
      `insert into public.syllabus_topics (test_id, title) select id, 'x' from public.tests limit 1`,
    );
  });

  it("cannot update or delete anything", async () => {
    const changed = await as("authenticated", STUDENT_9, async (tx) => {
      const a = await tx.query(`update public.tests set total_marks = 1`);
      const b = await tx.query(`delete from public.syllabus_topics`);
      const c = await tx.query(`update public.profiles set role = 'admin' where id = $1`, [STUDENT_9]);
      const d = await tx.query(`delete from public.phases`);
      return [a.affectedRows, b.affectedRows, c.affectedRows, d.affectedRows];
    });
    expect(changed).toEqual([0, 0, 0, 0]);
    const role = await db.query<{ role: string }>(`select role from public.profiles where id = $1`, [STUDENT_9]);
    expect(role.rows[0].role).toBe("student");
  });

  it("see nothing once deactivated", async () => {
    const [tests, phases] = await as("authenticated", INACTIVE, async (tx) => [
      await count(tx, `select 1 from public.tests`),
      await count(tx, `select 1 from public.phases`),
    ]);
    expect(tests).toBe(0);
    expect(phases).toBe(0);
  });
});

describe("admins", () => {
  it("see every test", async () => {
    expect(await as("authenticated", ADMIN, (tx) => count(tx, `select 1 from public.tests`))).toBe(176);
  });

  it("can create, update and delete content", async () => {
    const result = await as("authenticated", ADMIN, async (tx) => {
      const phase = await tx.query<{ id: string }>(
        `insert into public.phases (name, sort_order) values ('Phase X', 99) returning id`,
      );
      const updated = await tx.query(`update public.tests set total_marks = 75 where batch_id = $1`, [class9Id]);
      const deleted = await tx.query(`delete from public.phases where id = $1`, [phase.rows[0].id]);
      return [updated.affectedRows, deleted.affectedRows];
    });
    expect(result).toEqual([88, 1]);
  });

  it("can manage student profiles", async () => {
    const affected = await as("authenticated", ADMIN, async (tx) => {
      const r = await tx.query(`update public.profiles set batch_id = $1 where id = $2`, [class10Id, STUDENT_9]);
      return r.affectedRows;
    });
    expect(affected).toBe(1);
  });

  it("cannot remove the last active admin", async () => {
    await expect(
      as("authenticated", ADMIN, (tx) =>
        tx.query(`update public.profiles set role = 'student' where id = $1`, [ADMIN]),
      ),
    ).rejects.toThrow(/last active admin/);
  });

  it("cannot delete a phase that still has tests", async () => {
    await expect(
      as("authenticated", ADMIN, (tx) => tx.query(`delete from public.phases where code = 'T1'`)),
    ).rejects.toThrow(/foreign key/);
  });
});

describe("replace_syllabus_topics", () => {
  const firstTest = async (tx: Transaction) =>
    (await tx.query<{ id: string }>(`select id from public.tests where batch_id = $1 order by test_date limit 1`, [class9Id]))
      .rows[0].id;

  it("lets admins replace topics atomically and in order", async () => {
    const titles = await as("authenticated", ADMIN, async (tx) => {
      const id = await firstTest(tx);
      await tx.query(`select public.replace_syllabus_topics($1, $2)`, [id, ["B", " ", "A"]]);
      return (
        await tx.query<{ title: string }>(
          `select title from public.syllabus_topics where test_id = $1 order by sort_order`,
          [id],
        )
      ).rows.map((r) => r.title);
    });
    expect(titles).toEqual(["B", "A"]);
  });

  it("refuses students", async () => {
    await expect(
      as("authenticated", STUDENT_9, async (tx) => {
        const id = await firstTest(tx);
        await tx.query(`select public.replace_syllabus_topics($1, $2)`, [id, ["hacked"]]);
      }),
    ).rejects.toThrow(/Only admins/);
  });
});

describe("login rate limiting", () => {
  it("is not callable by browser roles", async () => {
    await expectDenied("anon", null, `select public.check_login_rate_limit('k', 5, 900)`);
    await expectDenied("authenticated", STUDENT_9, `select public.check_login_rate_limit('k', 5, 900)`);
    await expectDenied("anon", null, `select * from public.login_attempts`);
  });

  it("blocks after the limit and resets after clearing", async () => {
    const results = await as("service_role", null, async (tx) => {
      const out: boolean[] = [];
      for (let i = 0; i < 4; i++) {
        const r = await tx.query<{ ok: boolean }>(`select public.check_login_rate_limit('key-a', 3, 900) as ok`);
        out.push(r.rows[0].ok);
      }
      await tx.query(`select public.clear_login_attempts('key-a')`);
      const r = await tx.query<{ ok: boolean }>(`select public.check_login_rate_limit('key-a', 3, 900) as ok`);
      out.push(r.rows[0].ok);
      return out;
    });
    expect(results).toEqual([true, true, true, false, true]);
  });
});

describe("results (class lists and marks)", () => {
  let s9: string; // linked to STUDENT_9
  let s9other: string; // classmate without a login
  let s10: string; // linked to STUDENT_10
  let c9Test: string; // a Class 9 test (30 marks)

  beforeAll(async () => {
    const ins = async (batch: string, name: string, profile: string | null) =>
      (
        await db.query<{ id: string }>(
          `insert into public.students (batch_id, full_name, profile_id) values ($1, $2, $3) returning id`,
          [batch, name, profile],
        )
      ).rows[0].id;
    s9 = await ins(class9Id, "Student Nine", STUDENT_9);
    s9other = await ins(class9Id, "Classmate", null);
    s10 = await ins(class10Id, "Student Ten", STUDENT_10);
    c9Test = (
      await db.query<{ id: string }>(
        `select t.id from public.tests t join public.phases p on p.id = t.phase_id
         join public.subjects s on s.id = t.subject_id
         where t.batch_id = $1 and p.code = 'T1' and s.code = 'ENG'`,
        [class9Id],
      )
    ).rows[0].id;
    await db.query(
      `insert into public.marks (test_id, student_id, obtained) values ($1, $2, 21), ($1, $3, 27)`,
      [c9Test, s9, s9other],
    );
  });

  it("lets a student read only their own record and marks", async () => {
    const seen = await as("authenticated", STUDENT_9, async (tx) => ({
      students: (await tx.query<{ id: string }>(`select id from public.students`)).rows.map((r) => r.id),
      marks: (await tx.query<{ obtained: string }>(`select obtained from public.marks`)).rows.map((r) => Number(r.obtained)),
    }));
    expect(seen.students).toEqual([s9]);
    expect(seen.marks).toEqual([21]);
  });

  it("shows nothing to a student with no linked record, or to anon", async () => {
    expect(await as("authenticated", STUDENT_10, (tx) => count(tx, `select 1 from public.marks`))).toBe(0);
    expect(await as("authenticated", SNEAKY, (tx) => count(tx, `select 1 from public.students`))).toBe(0);
    await expectDenied("anon", null, `select * from public.marks`);
  });

  it("stops students from changing marks or links", async () => {
    await expectDenied("authenticated", STUDENT_9, `insert into public.marks (test_id, student_id, obtained) values ($1, $2, 30)`, [c9Test, s9]);
    const changed = await as("authenticated", STUDENT_9, async (tx) => ({
      marks: (await tx.query(`update public.marks set obtained = 30`)).affectedRows,
      link: (await tx.query(`update public.students set profile_id = $1 where id = $2`, [STUDENT_9, s9other])).affectedRows,
    }));
    expect(changed).toEqual({ marks: 0, link: 0 });
    await expect(as("authenticated", STUDENT_9, (tx) => tx.query(`select public.save_marks('[]'::jsonb)`))).rejects.toThrow(
      /only admins/i,
    );
  });

  it("lets admins save a grid: numbers, absent and clearing", async () => {
    const result = await as("authenticated", ADMIN, async (tx) => {
      await tx.query(`select public.save_marks($1::jsonb)`, [
        JSON.stringify([
          { student_id: s9, test_id: c9Test, obtained: 25.5, absent: false },
          { student_id: s9other, test_id: c9Test, obtained: null, absent: false },
        ]),
      ]);
      await tx.query(`select public.save_marks($1::jsonb)`, [
        JSON.stringify([{ student_id: s9other, test_id: c9Test, obtained: null, absent: true }]),
      ]);
      return (
        await tx.query<{ student_id: string; obtained: string | null; is_absent: boolean }>(
          `select student_id, obtained, is_absent from public.marks where test_id = $1 order by is_absent`,
          [c9Test],
        )
      ).rows;
    });
    expect(result).toEqual([
      { student_id: s9, obtained: "25.50", is_absent: false },
      { student_id: s9other, obtained: null, is_absent: true },
    ]);
  });

  it("rejects marks above the total or for another class", async () => {
    await expect(
      as("authenticated", ADMIN, (tx) => tx.query(`insert into public.marks (test_id, student_id, obtained) values ($1, $2, 31)`, [c9Test, s9])),
    ).rejects.toThrow(/cannot be more than the total/i);
    await expect(
      as("authenticated", ADMIN, (tx) => tx.query(`insert into public.marks (test_id, student_id, obtained) values ($1, $2, 10)`, [c9Test, s10])),
    ).rejects.toThrow(/not in the class/i);
    await expect(
      as("authenticated", ADMIN, (tx) => tx.query(`update public.tests set total_marks = 20 where id = $1`, [c9Test])),
    ).rejects.toThrow(/already have more than 20/i);
  });

  it("tells a student their class position but nothing about classmates", async () => {
    const t1 = (await db.query<{ id: string }>(`select id from public.phases where code = 'T1'`)).rows[0].id;
    const position = (user: string, student: string) =>
      as("authenticated", user, async (tx) =>
        (await tx.query<{ class_position: number; ranked: number }>(`select * from public.phase_position($1, $2)`, [student, t1])).rows,
      );
    // Student Nine has 21/30 (70%), the classmate 27/30 (90%).
    expect(await position(STUDENT_9, s9)).toEqual([{ class_position: 2, ranked: 2 }]);
    expect(await position(STUDENT_9, s9other)).toEqual([]);
    expect(await position(STUDENT_10, s9)).toEqual([]);
    expect(await position(ADMIN, s9other)).toEqual([{ class_position: 1, ranked: 2 }]);
  });

  it("hides marks once the student's login is deactivated", async () => {
    await db.query(`update public.profiles set is_active = false where id = $1`, [STUDENT_9]);
    try {
      expect(await as("authenticated", STUDENT_9, (tx) => count(tx, `select 1 from public.marks`))).toBe(0);
    } finally {
      await db.query(`update public.profiles set is_active = true where id = $1`, [STUDENT_9]);
    }
  });
});

const PRIVATE_IMPORT = "supabase/private/import_marks_t1_t4.sql";
describe.skipIf(!existsSync(join(root, PRIVATE_IMPORT)))("private marks import", () => {
  it("matches every mark to a test and a student, and can be re-run", async () => {
    await db.exec(read(PRIVATE_IMPORT));
    await db.exec(read(PRIVATE_IMPORT));
    const rows = await db.query<{ n: number; students: number }>(
      `select count(*)::int n, count(distinct student_id)::int students from public.marks m
       join public.students s on s.id = m.student_id where s.profile_id is null and s.full_name <> 'Classmate'`,
    );
    expect(rows.rows[0]).toEqual({ n: 418, students: 26 });
  });
});
