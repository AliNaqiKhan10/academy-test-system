import "server-only";
import { revalidatePath } from "next/cache";
import type { z } from "zod";
import { assertAdmin, AuthorizationError, type CurrentUser } from "@/lib/auth/session";
import { fieldErrorsOf, formToObject, type ActionState } from "@/lib/validation/auth";

export type ActionResult = NonNullable<ActionState>;

/** A Postgres/PostgREST error turned into a message an admin can act on. */
export function friendlyDbError(error: { code?: string; message?: string } | null | undefined, fallback: string): string {
  switch (error?.code) {
    case "23505":
      return "A record with this name already exists.";
    case "23503":
      return "This record is still in use. Move or delete the items that use it first.";
    case "23514":
      return "One of the values is out of range.";
    case "42501":
      return "You are not allowed to do this.";
    case "P0001":
      return error.message ?? fallback;
    default:
      return fallback;
  }
}

/** Revalidate every page that shows schedule data so students see changes immediately. */
export function revalidateSchedule() {
  revalidatePath("/admin", "layout");
  revalidatePath("/dashboard");
  revalidatePath("/tests/[id]", "page");
}

/**
 * Wrap a Server Action: verify the caller is an admin, validate the form with
 * Zod, run the handler, and turn unexpected errors into a safe message.
 */
export function adminAction<S extends z.ZodType>(
  schema: S,
  handler: (input: z.infer<S>, admin: CurrentUser) => Promise<ActionResult>,
) {
  return async (_prev: ActionState, formData: FormData): Promise<ActionResult> => {
    try {
      const admin = await assertAdmin();
      const parsed = schema.safeParse(formToObject(formData));
      if (!parsed.success) {
        return { ok: false, message: "Please fix the highlighted fields.", fieldErrors: fieldErrorsOf(parsed.error) };
      }
      return await handler(parsed.data, admin);
    } catch (error) {
      if (error instanceof AuthorizationError) return { ok: false, message: error.message };
      // Log only the message: never form values (they may include passwords).
      console.error("[admin-action]", error instanceof Error ? error.message : "unknown error");
      return { ok: false, message: "Something went wrong. Please try again." };
    }
  };
}
