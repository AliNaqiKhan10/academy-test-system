"use client";

import { useRouter } from "next/navigation";
import { useActionState, useState } from "react";
import { KeyRound, Pencil, Power, UserPlus, Users } from "lucide-react";
import { ConfirmAction } from "@/components/admin/confirm-action";
import { useActionFeedback } from "@/components/admin/use-action-feedback";
import { ActionForm } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/form";
import { Card, EmptyState } from "@/components/ui/misc";
import { cn, initials } from "@/lib/utils";
import type { UserRole } from "@/types/database";
import { createStudent, resetStudentPassword, setStudentActive, updateStudent } from "../actions/students";

export type StudentRowView = {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  batch_id: string | null;
  batch_name: string | null;
  roll_number: string | null;
  phone: string | null;
  is_active: boolean;
  created_at: string;
  is_me: boolean;
};

type Batch = { id: string; name: string; is_active: boolean };

type DialogState = { kind: "create" } | { kind: "edit"; row: StudentRowView } | { kind: "password"; row: StudentRowView } | null;

export function StudentsManager({ rows, batches, total }: { rows: StudentRowView[]; batches: Batch[]; total: number }) {
  const [dialog, setDialog] = useState<DialogState>(null);
  const close = () => setDialog(null);

  return (
    <>
      <div className="mb-4 flex justify-end">
        <Button onClick={() => setDialog({ kind: "create" })}>
          <UserPlus className="h-4 w-4" aria-hidden />
          Add student
        </Button>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={<Users className="h-10 w-10" />}
          title={total === 0 ? "No accounts yet" : "No accounts match these filters"}
          description={total === 0 ? "Add your first student to give them access." : "Try clearing a filter."}
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[48rem] text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-[0.7rem] uppercase tracking-wider text-slate-500">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">Name</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Class</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Roll no.</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Status</th>
                  <th scope="col" className="px-4 py-3"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((row) => (
                  <tr key={row.id} className={cn("transition-colors hover:bg-brand-50/40", !row.is_active && "bg-slate-50/80 text-slate-500")}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-semibold text-brand-800" aria-hidden>
                          {initials(row.full_name)}
                        </span>
                        <div className="min-w-0">
                          <p className="font-medium text-slate-900">
                            {row.full_name}
                            {row.role === "admin" && (
                              <span className="ml-2 rounded bg-brand-100 px-1.5 py-0.5 text-xs font-medium text-brand-800">Admin</span>
                            )}
                            {row.is_me && <span className="ml-1 text-xs text-slate-400">(you)</span>}
                          </p>
                          <p className="truncate text-xs text-slate-500">{row.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">{row.role === "admin" ? "—" : (row.batch_name ?? <span className="text-amber-700">Not assigned</span>)}</td>
                    <td className="whitespace-nowrap px-4 py-3">{row.roll_number ?? "—"}</td>
                    <td className="px-4 py-3">
                      <span
                        className={cn(
                          "inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset",
                          row.is_active ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : "bg-slate-200 text-slate-600 ring-slate-300",
                        )}
                      >
                        {row.is_active ? "Active" : "Deactivated"}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2 text-right">
                      <Button variant="ghost" size="sm" onClick={() => setDialog({ kind: "edit", row })} aria-label={`Edit ${row.full_name}`}>
                        <Pencil className="h-4 w-4" aria-hidden />
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => setDialog({ kind: "password", row })} aria-label={`Reset password for ${row.full_name}`}>
                        <KeyRound className="h-4 w-4" aria-hidden />
                      </Button>
                      {!row.is_me && (
                        <ConfirmAction
                          action={setStudentActive}
                          fields={{ id: row.id, active: String(!row.is_active) }}
                          title={row.is_active ? `Deactivate ${row.full_name}?` : `Reactivate ${row.full_name}?`}
                          description={
                            row.is_active
                              ? "They will be signed out and unable to sign in. Their account is kept, so you can reactivate it later."
                              : "They will be able to sign in again with their existing password."
                          }
                          confirmLabel={row.is_active ? "Deactivate" : "Reactivate"}
                          tone={row.is_active ? "danger" : "primary"}
                          buttonProps={{
                            "aria-label": `${row.is_active ? "Deactivate" : "Reactivate"} ${row.full_name}`,
                            className: row.is_active ? "text-red-600 hover:bg-red-50" : "text-emerald-700 hover:bg-emerald-50",
                          }}
                        >
                          <Power className="h-4 w-4" aria-hidden />
                        </ConfirmAction>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Dialog
        open={dialog?.kind === "create" || dialog?.kind === "edit"}
        onClose={close}
        title={dialog?.kind === "edit" ? `Edit ${dialog.row.full_name}` : "Add student"}
        description={dialog?.kind === "create" ? "They will sign in at the shared login page with this email." : undefined}
      >
        {(dialog?.kind === "create" || dialog?.kind === "edit") && (
          <StudentForm key={dialog.kind === "edit" ? dialog.row.id : "new"} row={dialog.kind === "edit" ? dialog.row : null} batches={batches} onDone={close} />
        )}
      </Dialog>

      <Dialog
        open={dialog?.kind === "password"}
        onClose={close}
        title="Reset password"
        description={dialog?.kind === "password" ? `For ${dialog.row.full_name} (${dialog.row.email})` : undefined}
        size="sm"
      >
        {dialog?.kind === "password" && <ResetPasswordForm row={dialog.row} onDone={close} />}
      </Dialog>
    </>
  );
}

function StudentForm({ row, batches, onDone }: { row: StudentRowView | null; batches: Batch[]; onDone: () => void }) {
  const router = useRouter();
  const [state, action, pending] = useActionState(row ? updateStudent : createStudent, null);
  const [mode, setMode] = useState<"password" | "invite">("password");
  const [role, setRole] = useState<UserRole>(row?.role ?? "student");
  const errors = state?.fieldErrors ?? {};
  useActionFeedback(state, () => {
    onDone();
    router.refresh();
  });

  return (
    <ActionForm action={action} className="space-y-4">
      {row && <input type="hidden" name="id" value={row.id} />}
      <Field label="Full name" required error={errors.full_name}>
        {(p) => <Input {...p} name="full_name" defaultValue={row?.full_name ?? ""} autoComplete="off" required />}
      </Field>
      <Field label="Email" required error={errors.email}>
        {(p) => <Input {...p} name="email" type="email" defaultValue={row?.email ?? ""} autoComplete="off" required />}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Role" error={errors.role}>
          {(p) => (
            <Select {...p} name="role" value={role} onChange={(e) => setRole(e.target.value as UserRole)} disabled={row?.is_me}>
              <option value="student">Student</option>
              <option value="admin">Admin</option>
            </Select>
          )}
        </Field>
        {row?.is_me && <input type="hidden" name="role" value="admin" />}
        <Field label="Class" error={errors.batch_id}>
          {(p) => (
            <Select {...p} name="batch_id" defaultValue={row?.batch_id ?? ""} disabled={role === "admin"}>
              <option value="">No class</option>
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                  {b.is_active ? "" : " (inactive)"}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Roll number" error={errors.roll_number}>
          {(p) => <Input {...p} name="roll_number" defaultValue={row?.roll_number ?? ""} />}
        </Field>
        <Field label="Phone" error={errors.phone}>
          {(p) => <Input {...p} name="phone" type="tel" defaultValue={row?.phone ?? ""} />}
        </Field>
      </div>
      {role === "admin" && !row?.is_me && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Admins can change all tests and accounts. Only give this role to staff.
        </p>
      )}

      {!row && (
        <fieldset className="space-y-3 rounded-lg border border-slate-200 p-3">
          <legend className="px-1 text-sm font-medium text-slate-700">How should they get access?</legend>
          <label className="flex items-start gap-2 text-sm">
            <input type="radio" name="mode" value="password" checked={mode === "password"} onChange={() => setMode("password")} className="mt-0.5 accent-[var(--brand)]" />
            <span>
              <span className="font-medium text-slate-900">Set a temporary password</span>
              <span className="block text-slate-500">You share it with them; they must change it at first sign-in.</span>
            </span>
          </label>
          <label className="flex items-start gap-2 text-sm">
            <input type="radio" name="mode" value="invite" checked={mode === "invite"} onChange={() => setMode("invite")} className="mt-0.5 accent-[var(--brand)]" />
            <span>
              <span className="font-medium text-slate-900">Email an invite link</span>
              <span className="block text-slate-500">They choose their own password from the email.</span>
            </span>
          </label>
          {mode === "password" && (
            <Field label="Temporary password" required error={errors.password} hint="At least 8 characters, with a letter and a number.">
              {(p) => <Input {...p} name="password" type="text" autoComplete="new-password" required />}
            </Field>
          )}
        </fieldset>
      )}

      <div className="flex justify-end gap-2 pt-2">
        <Button variant="outline" onClick={onDone} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" loading={pending}>
          {row ? "Save changes" : mode === "invite" ? "Send invite" : "Create account"}
        </Button>
      </div>
    </ActionForm>
  );
}

function ResetPasswordForm({ row, onDone }: { row: StudentRowView; onDone: () => void }) {
  const [state, action, pending] = useActionState(resetStudentPassword, null);
  const [mode, setMode] = useState<"temporary" | "email">("temporary");
  useActionFeedback(state, onDone);

  return (
    <ActionForm action={action} className="space-y-4">
      <input type="hidden" name="id" value={row.id} />
      <div className="space-y-2">
        <label className="flex items-center gap-2 text-sm">
          <input type="radio" name="mode" value="temporary" checked={mode === "temporary"} onChange={() => setMode("temporary")} className="accent-[var(--brand)]" />
          Set a temporary password
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="radio" name="mode" value="email" checked={mode === "email"} onChange={() => setMode("email")} className="accent-[var(--brand)]" />
          Email them a reset link
        </label>
      </div>
      {mode === "temporary" && (
        <Field label="Temporary password" required error={state?.fieldErrors?.password} hint="They must change it at next sign-in.">
          {(p) => <Input {...p} name="password" type="text" autoComplete="new-password" required />}
        </Field>
      )}
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={onDone} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" loading={pending}>
          {mode === "email" ? "Send email" : "Set password"}
        </Button>
      </div>
    </ActionForm>
  );
}
