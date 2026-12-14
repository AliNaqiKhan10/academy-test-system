"use client";

import { useActionState, useState } from "react";
import { Link2, Pencil, Plus, Trash2, UserRound } from "lucide-react";
import { deleteClassListStudent, linkClassLogins, saveClassListStudent } from "@/app/admin/actions/results";
import { ConfirmAction } from "@/components/admin/confirm-action";
import { useActionFeedback } from "@/components/admin/use-action-feedback";
import { ActionForm } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/form";
import { Alert, Card, EmptyState } from "@/components/ui/misc";

export type ClassListRow = {
  id: string;
  name: string;
  full_name: string;
  roll_number: string | null;
  batch_id: string;
  profile_id: string | null;
  login_email: string | null;
  markCount: number;
};

export type LoginOption = { id: string; label: string; linkedTo: string | null };

export function ClassListManager({
  rows,
  batch,
  classes,
  logins,
}: {
  rows: ClassListRow[];
  batch: { id: string; name: string };
  classes: { id: string; name: string }[];
  logins: LoginOption[];
}) {
  const [editing, setEditing] = useState<ClassListRow | "new" | null>(null);
  const unlinked = rows.filter((r) => !r.profile_id).length;
  const freeLogins = logins.filter((l) => !l.linkedTo).length;

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-500">
          {rows.length} student{rows.length === 1 ? "" : "s"} in {batch.name}
          {rows.length > 0 && ` · ${unlinked} without a login`}
        </p>
        <div className="flex flex-wrap gap-2">
          {unlinked > 0 && freeLogins > 0 && <LinkMatchingButton batchId={batch.id} />}
          <Button onClick={() => setEditing("new")}>
            <Plus className="h-4 w-4" aria-hidden />
            Add student
          </Button>
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={<UserRound className="h-10 w-10" />}
          title="No students in this class list"
          description="Add the students who sit this class's tests."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-[0.7rem] uppercase tracking-wider text-slate-500">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Student
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Login
                  </th>
                  <th scope="col" className="w-24 px-4 py-3 font-semibold">
                    Marks
                  </th>
                  <th scope="col" className="px-4 py-3">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((row) => (
                  <tr key={row.id} className="transition-colors hover:bg-brand-50/40">
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{row.full_name}</p>
                      {row.roll_number && <p className="text-xs text-slate-500">Roll no. {row.roll_number}</p>}
                    </td>
                    <td className="px-4 py-3">
                      {row.profile_id ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                          <Link2 className="h-3.5 w-3.5" aria-hidden />
                          {row.login_email ?? "Linked"}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">Not linked — can&apos;t see results yet</span>
                      )}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-slate-600">{row.markCount}</td>
                    <td className="whitespace-nowrap px-4 py-2 text-right">
                      <Button variant="ghost" size="sm" onClick={() => setEditing(row)} aria-label={`Edit ${row.full_name}`}>
                        <Pencil className="h-4 w-4" aria-hidden />
                        <span className="hidden sm:inline">Edit</span>
                      </Button>
                      <ConfirmAction
                        action={deleteClassListStudent}
                        fields={{ id: row.id }}
                        title={`Delete ${row.full_name}?`}
                        description={
                          row.markCount > 0
                            ? `This also deletes their ${row.markCount} marks. This cannot be undone.`
                            : "They will be removed from this class list. Their login (if any) is not affected."
                        }
                        confirmLabel="Delete"
                        buttonProps={{
                          "aria-label": `Delete ${row.full_name}`,
                          className: "text-red-600 hover:bg-red-50 hover:text-red-700",
                        }}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden />
                        <span className="hidden sm:inline">Delete</span>
                      </ConfirmAction>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Dialog
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === "new" ? "Add student" : "Edit student"}
        description="Link a login so this student can see their own results and download result cards."
      >
        {editing !== null && (
          <StudentForm
            key={editing === "new" ? "new" : editing.id}
            row={editing === "new" ? null : editing}
            batchId={batch.id}
            classes={classes}
            logins={logins}
            onDone={() => setEditing(null)}
          />
        )}
      </Dialog>
    </>
  );
}

/** Links every free login in the class to the class-list name it matches. */
function LinkMatchingButton({ batchId }: { batchId: string }) {
  const [state, formAction, pending] = useActionState(linkClassLogins, null);
  useActionFeedback(state);
  return (
    <form action={formAction}>
      <input type="hidden" name="id" value={batchId} />
      <Button type="submit" variant="outline" loading={pending}>
        <Link2 className="h-4 w-4" aria-hidden />
        Link matching logins
      </Button>
    </form>
  );
}

function StudentForm({
  row,
  batchId,
  classes,
  logins,
  onDone,
}: {
  row: ClassListRow | null;
  batchId: string;
  classes: { id: string; name: string }[];
  logins: LoginOption[];
  onDone: () => void;
}) {
  const [state, formAction, pending] = useActionState(saveClassListStudent, null);
  useActionFeedback(state, () => {
    onDone();
  });
  const available = logins.filter((l) => !l.linkedTo || l.linkedTo === row?.id);

  return (
    <ActionForm action={formAction} className="space-y-4">
      {state && !state.ok && state.fieldErrors && <Alert tone="error">{state.message}</Alert>}
      <input type="hidden" name="id" value={row?.id ?? ""} />
      <Field label="Full name" required error={state?.fieldErrors?.full_name}>
        {(props) => <Input {...props} name="full_name" defaultValue={row?.full_name ?? ""} required maxLength={120} />}
      </Field>
      <Field label="Roll number" error={state?.fieldErrors?.roll_number}>
        {(props) => <Input {...props} name="roll_number" defaultValue={row?.roll_number ?? ""} maxLength={40} />}
      </Field>
      <Field
        label="Class"
        required
        error={state?.fieldErrors?.batch_id}
        hint={row && row.markCount > 0 ? "Can't be changed once the student has marks." : undefined}
      >
        {(props) => (
          <Select {...props} name="batch_id" defaultValue={row?.batch_id ?? batchId} disabled={Boolean(row && row.markCount > 0)}>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        )}
      </Field>
      {row && row.markCount > 0 && <input type="hidden" name="batch_id" value={row.batch_id} />}
      <Field
        label="Student login"
        error={state?.fieldErrors?.profile_id}
        hint={
          available.length === 0
            ? "No free student logins in this class. Create one on the Students page."
            : "Only logins in the same class that aren't linked to someone else are listed."
        }
      >
        {(props) => (
          <Select {...props} name="profile_id" defaultValue={row?.profile_id ?? ""}>
            <option value="">No login</option>
            {available.map((login) => (
              <option key={login.id} value={login.id}>
                {login.label}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <div className="flex justify-end gap-2 pt-2">
        <Button variant="outline" onClick={onDone} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" loading={pending}>
          Save
        </Button>
      </div>
    </ActionForm>
  );
}
