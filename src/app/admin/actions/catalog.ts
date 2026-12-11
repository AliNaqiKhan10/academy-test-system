"use server";

import { z } from "zod";
import { adminAction, friendlyDbError, revalidateSchedule, type ActionResult } from "@/lib/admin-action";
import { createClient } from "@/lib/supabase/server";
import { batchSchema, idSchema, phaseSchema, subjectSchema } from "@/lib/validation/admin";

/** Optional hidden "id" field: present = update, empty = create. */
const optionalId = {
  id: z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : v))
    .pipe(z.uuid().nullable())
    .optional(),
};

type CatalogTable = "phases" | "subjects" | "batches";

const labels: Record<CatalogTable, string> = { phases: "Phase", subjects: "Subject", batches: "Class" };

async function upsert(table: CatalogTable, id: string | null | undefined, fields: Record<string, unknown>): Promise<ActionResult> {
  const supabase = await createClient();
  const label = labels[table];
  const { error } = id
    ? await supabase.from(table).update(fields as never).eq("id", id)
    : await supabase.from(table).insert(fields as never);
  if (error) return { ok: false, message: friendlyDbError(error, `Could not save the ${label.toLowerCase()}.`) };
  revalidateSchedule();
  return { ok: true, message: id ? `${label} updated.` : `${label} created.` };
}

async function remove(table: CatalogTable, id: string, inUseMessage: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error, count } = await supabase.from(table).delete({ count: "exact" }).eq("id", id);
  if (error) {
    return { ok: false, message: error.code === "23503" ? inUseMessage : friendlyDbError(error, "Could not delete.") };
  }
  if (!count) return { ok: false, message: "That record no longer exists." };
  revalidateSchedule();
  return { ok: true, message: `${labels[table]} deleted.` };
}

export const savePhase = adminAction(phaseSchema.extend(optionalId), async ({ id, ...fields }) => upsert("phases", id, fields));
export const deletePhase = adminAction(idSchema, async ({ id }) =>
  remove("phases", id, "This phase still has tests. Move or delete its tests first."),
);

export const saveSubject = adminAction(subjectSchema.extend(optionalId), async ({ id, ...fields }) =>
  upsert("subjects", id, fields),
);
export const deleteSubject = adminAction(idSchema, async ({ id }) =>
  remove("subjects", id, "This subject still has tests. Move or delete its tests first."),
);

export const saveBatch = adminAction(batchSchema.extend(optionalId), async ({ id, ...fields }) => upsert("batches", id, fields));
export const deleteBatch = adminAction(idSchema, async ({ id }) =>
  remove("batches", id, "This class still has tests assigned. Move or delete them first."),
);
