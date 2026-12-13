import { z } from "zod";
import { MANUAL_STATUSES } from "@/lib/status";
import { emailSchema, newPasswordSchema } from "@/lib/validation/auth";

// ---------- Field helpers (FormData values are always strings) ---------------

const uuid = (message = "Select an option") =>
  z
    .string({ message })
    .trim()
    .pipe(z.uuid({ message }));

/**
 * Optional form value: a missing field (disabled/hidden inputs are not
 * submitted) is treated like an empty string.
 */
const maybe = () =>
  z
    .string()
    .optional()
    .transform((v) => (v ?? "").trim());

/** "" -> null, otherwise a UUID. */
const optionalUuid = maybe()
  .transform((v) => (v === "" || v === "all" ? null : v))
  .pipe(z.uuid({ message: "Invalid selection" }).nullable());

const requiredText = (label: string, max: number, min = 1) =>
  z
    .string()
    .trim()
    .min(min, min === 1 ? `${label} is required` : `${label} must be at least ${min} characters`)
    .max(max, `${label} must be at most ${max} characters`);

/** Trimmed text; empty becomes null. */
const optionalText = (label: string, max: number) =>
  maybe()
    .pipe(z.string().max(max, `${label} must be at most ${max} characters`))
    .transform((v) => (v === "" ? null : v));

const optionalInt = (label: string, min: number, max: number) =>
  maybe()
    .transform((v) => (v === "" ? null : Number(v)))
    .pipe(
      z
        .number({ message: `${label} must be a number` })
        .int(`${label} must be a whole number`)
        .min(min, `${label} must be at least ${min}`)
        .max(max, `${label} must be at most ${max}`)
        .nullable(),
    );

const dateString = z
  .string()
  .trim()
  .min(1, "Date is required")
  .pipe(z.iso.date({ message: "Enter a valid date" }));

const timeString = maybe()
  .transform((v) => (v === "" ? null : v))
  .pipe(
    z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, "Enter a valid time")
      .nullable(),
  );

const hexColor = z
  .string()
  .trim()
  .regex(/^#[0-9a-fA-F]{6}$/, "Pick a valid color");

const checkbox = z
  .string()
  .optional()
  .transform((v) => v === "on" || v === "true");

// ---------- Tests --------------------------------------------------------------

export const MAX_TOPICS = 100;

/** One topic per line; blank lines dropped. */
export function parseTopics(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "").trim())
    .filter(Boolean);
}

export const testSchema = z.object({
  phase_id: uuid("Select a phase"),
  subject_id: uuid("Select a subject"),
  batch_id: optionalUuid,
  title: optionalText("Title", 150),
  test_date: dateString,
  start_time: timeString,
  duration_minutes: optionalInt("Duration", 1, 600),
  total_marks: optionalInt("Total marks", 1, 1000),
  instructions: optionalText("Instructions", 2000),
  manual_status: maybe()
    .transform((v) => (v === "" || v === "auto" ? null : v))
    .pipe(z.enum(MANUAL_STATUSES, { message: "Invalid status" }).nullable()),
  status_note: optionalText("Status note", 300),
  topics: maybe()
    .pipe(z.string().max(50_000, "Syllabus is too long"))
    .transform(parseTopics)
    .pipe(
      z
        .array(z.string().max(500, "Each syllabus line must be at most 500 characters"))
        .max(MAX_TOPICS, `At most ${MAX_TOPICS} syllabus lines`),
    ),
});
export type TestInput = z.infer<typeof testSchema>;

export const testStatusSchema = z.object({
  id: uuid("Invalid test"),
  manual_status: z.enum(["auto", ...MANUAL_STATUSES]),
});

// ---------- Phases / subjects / batches --------------------------------------------

export const phaseSchema = z.object({
  name: requiredText("Name", 80),
  code: optionalText("Code", 20),
  description: optionalText("Description", 500),
  sort_order: optionalInt("Order", 0, 10_000).transform((v) => v ?? 0),
});

export const subjectSchema = z.object({
  name: requiredText("Name", 80),
  code: optionalText("Code", 20),
  color: hexColor,
  sort_order: optionalInt("Order", 0, 10_000).transform((v) => v ?? 0),
});

export const batchSchema = z.object({
  name: requiredText("Name", 80),
  description: optionalText("Description", 500),
  sort_order: optionalInt("Order", 0, 10_000).transform((v) => v ?? 0),
  is_active: checkbox,
});

export const idSchema = z.object({ id: uuid("Invalid record") });

// ---------- Students ------------------------------------------------------------

const roleSchema = z.enum(["student", "admin"], { message: "Select a role" });

const profileFields = {
  full_name: requiredText("Full name", 120, 2),
  batch_id: optionalUuid,
  roll_number: optionalText("Roll number", 40),
  phone: optionalText("Phone", 30),
  role: roleSchema,
};

export const createStudentSchema = z
  .object({
    ...profileFields,
    email: emailSchema,
    mode: z.enum(["password", "invite"]),
    password: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.mode === "password") {
      const result = newPasswordSchema.safeParse(data.password ?? "");
      if (!result.success) {
        ctx.addIssue({ code: "custom", path: ["password"], message: result.error.issues[0].message });
      }
    }
  });

export const updateStudentSchema = z.object({
  id: uuid("Invalid student"),
  ...profileFields,
  email: emailSchema,
});

export const resetStudentPasswordSchema = z
  .object({
    id: uuid("Invalid student"),
    mode: z.enum(["temporary", "email"]),
    password: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.mode === "temporary") {
      const result = newPasswordSchema.safeParse(data.password ?? "");
      if (!result.success) {
        ctx.addIssue({ code: "custom", path: ["password"], message: result.error.issues[0].message });
      }
    }
  });

export const setActiveSchema = z.object({
  id: uuid("Invalid student"),
  active: z.enum(["true", "false"]).transform((v) => v === "true"),
});

// ---------- Results ----------------------------------------------------------

/** A class-list entry (a student who gets results, with or without a login). */
export const classListStudentSchema = z.object({
  id: optionalUuid,
  batch_id: uuid("Select a class"),
  full_name: requiredText("Name", 120),
  roll_number: optionalText("Roll number", 40),
  profile_id: optionalUuid,
});

const markEntry = z.object({
  student_id: z.uuid(),
  test_id: z.uuid(),
  obtained: z.number().min(0).max(1000).multipleOf(0.01).nullable(),
  absent: z.boolean(),
});

/** Sent as JSON in one form field, since a marks grid has hundreds of cells. */
export const saveMarksSchema = z.object({
  entries: z
    .string()
    .max(500_000)
    .transform((value, ctx) => {
      try {
        return JSON.parse(value) as unknown;
      } catch {
        ctx.addIssue({ code: "custom", message: "Invalid marks data" });
        return z.NEVER;
      }
    })
    .pipe(z.array(markEntry).min(1, "Nothing to save").max(2000, "Too many changes at once")),
});
