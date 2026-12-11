import { describe, expect, it } from "vitest";
import { loginSchema, resetPasswordSchema } from "@/lib/validation/auth";
import { createStudentSchema, parseTopics, testSchema } from "@/lib/validation/admin";

const PHASE = "11111111-1111-4111-8111-111111111111";
const SUBJECT = "22222222-2222-4222-8222-222222222222";

const validTest = {
  phase_id: PHASE,
  subject_id: SUBJECT,
  batch_id: "",
  title: "",
  test_date: "2026-12-12",
  start_time: "08:00",
  duration_minutes: "60",
  total_marks: "50",
  instructions: "",
  manual_status: "auto",
  status_note: "",
  topics: "Chapter 1\n\n- Chapter 2\n3. حمد\n",
};

describe("testSchema", () => {
  it("normalises empty values to null and parses topics", () => {
    const result = testSchema.parse(validTest);
    expect(result).toMatchObject({
      batch_id: null,
      title: null,
      start_time: "08:00",
      duration_minutes: 60,
      total_marks: 50,
      manual_status: null,
      topics: ["Chapter 1", "Chapter 2", "حمد"],
    });
  });

  it("accepts fields that the browser did not submit", () => {
    const partial: Partial<typeof validTest> = { ...validTest };
    delete partial.status_note;
    delete partial.batch_id;
    expect(testSchema.safeParse(partial).success).toBe(true);
  });

  it("rejects bad dates, times, numbers and statuses", () => {
    const bad = testSchema.safeParse({
      ...validTest,
      test_date: "2026-02-30",
      start_time: "25:00",
      duration_minutes: "abc",
      total_marks: "0",
      manual_status: "hacked",
      phase_id: "not-a-uuid",
    });
    expect(bad.success).toBe(false);
    const fields = Object.keys(bad.error!.flatten().fieldErrors);
    expect(fields).toEqual(
      expect.arrayContaining(["test_date", "start_time", "duration_minutes", "total_marks", "manual_status", "phase_id"]),
    );
  });

  it("limits the number of topics", () => {
    const many = Array.from({ length: 101 }, (_, i) => `Topic ${i}`).join("\n");
    expect(testSchema.safeParse({ ...validTest, topics: many }).success).toBe(false);
  });
});

describe("parseTopics", () => {
  it("strips list markers and blank lines", () => {
    expect(parseTopics("  * one \r\n\n2) two\n•  three")).toEqual(["one", "two", "three"]);
  });
});

describe("createStudentSchema", () => {
  const base = { full_name: "Ayesha Khan", email: " Ayesha@Example.com ", batch_id: "", roll_number: "", phone: "", role: "student" };

  it("requires a strong temporary password in password mode", () => {
    expect(createStudentSchema.safeParse({ ...base, mode: "password", password: "short" }).success).toBe(false);
    const ok = createStudentSchema.parse({ ...base, mode: "password", password: "Welcome123" });
    expect(ok.email).toBe("ayesha@example.com");
  });

  it("does not need a password for invites", () => {
    expect(createStudentSchema.safeParse({ ...base, mode: "invite" }).success).toBe(true);
  });

  it("rejects unknown roles", () => {
    expect(createStudentSchema.safeParse({ ...base, mode: "invite", role: "superuser" }).success).toBe(false);
  });
});

describe("auth schemas", () => {
  it("validates login input", () => {
    expect(loginSchema.safeParse({ email: "x", password: "" }).success).toBe(false);
    expect(loginSchema.safeParse({ email: "a@b.co", password: "pw" }).success).toBe(true);
  });

  it("requires matching new passwords", () => {
    const result = resetPasswordSchema.safeParse({ password: "Abcdefg1", confirmPassword: "Abcdefg2" });
    expect(result.success).toBe(false);
  });
});
