"use client";

import { useRouter } from "next/navigation";
import { useActionState, useState, type ReactNode } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { ConfirmAction } from "@/components/admin/confirm-action";
import { useActionFeedback } from "@/components/admin/use-action-feedback";
import { ActionForm } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/form";
import { Alert, Card, EmptyState } from "@/components/ui/misc";
import type { ActionState } from "@/lib/validation/auth";

type Action = (prev: ActionState, formData: FormData) => Promise<NonNullable<ActionState>>;

export type CatalogField = {
  name: string;
  label: string;
  type?: "text" | "textarea" | "number" | "color" | "checkbox";
  required?: boolean;
  hint?: string;
  placeholder?: string;
  defaultValue?: string;
};

export type CatalogColumn<Row> = {
  header: string;
  cell: (row: Row) => ReactNode;
  className?: string;
};

type Row = { id: string; name: string } & Record<string, unknown>;

/**
 * List + create/edit dialog + delete confirmation for simple lookup tables
 * (phases, subjects, classes).
 */
export function CatalogManager<T extends Row>({
  noun,
  rows,
  fields,
  columns,
  saveAction,
  deleteAction,
  deleteDescription,
  emptyIcon,
}: {
  noun: string;
  rows: T[];
  fields: CatalogField[];
  columns: CatalogColumn<T>[];
  saveAction: Action;
  deleteAction: Action;
  deleteDescription: (row: T) => string;
  emptyIcon?: ReactNode;
}) {
  const [editing, setEditing] = useState<T | "new" | null>(null);

  return (
    <>
      <div className="mb-4 flex justify-end">
        <Button onClick={() => setEditing("new")}>
          <Plus className="h-4 w-4" aria-hidden />
          Add {noun.toLowerCase()}
        </Button>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={emptyIcon}
          title={`No ${noun.toLowerCase()}s yet`}
          description={`Add your first ${noun.toLowerCase()} to get started.`}
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-[0.7rem] uppercase tracking-wider text-slate-500">
                <tr>
                  {columns.map((column) => (
                    <th key={column.header} scope="col" className={`px-4 py-3 font-semibold ${column.className ?? ""}`}>
                      {column.header}
                    </th>
                  ))}
                  <th scope="col" className="px-4 py-3 text-right font-semibold">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((row) => (
                  <tr key={row.id} className="transition-colors hover:bg-brand-50/40">
                    {columns.map((column) => (
                      <td key={column.header} className={`px-4 py-3 ${column.className ?? ""}`}>
                        {column.cell(row)}
                      </td>
                    ))}
                    <td className="whitespace-nowrap px-4 py-2 text-right">
                      <Button variant="ghost" size="sm" onClick={() => setEditing(row)} aria-label={`Edit ${row.name}`}>
                        <Pencil className="h-4 w-4" aria-hidden />
                        <span className="hidden sm:inline">Edit</span>
                      </Button>
                      <ConfirmAction
                        action={deleteAction}
                        fields={{ id: row.id }}
                        title={`Delete ${row.name}?`}
                        description={deleteDescription(row)}
                        confirmLabel="Delete"
                        buttonProps={{ "aria-label": `Delete ${row.name}`, className: "text-red-600 hover:bg-red-50 hover:text-red-700" }}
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
        title={editing === "new" ? `Add ${noun.toLowerCase()}` : `Edit ${noun.toLowerCase()}`}
      >
        {editing !== null && (
          <CatalogForm
            key={editing === "new" ? "new" : editing.id}
            row={editing === "new" ? null : editing}
            fields={fields}
            action={saveAction}
            onDone={() => setEditing(null)}
          />
        )}
      </Dialog>
    </>
  );
}

function CatalogForm({
  row,
  fields,
  action,
  onDone,
}: {
  row: Row | null;
  fields: CatalogField[];
  action: Action;
  onDone: () => void;
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(action, null);
  useActionFeedback(state, () => {
    onDone();
    router.refresh();
  });

  const valueOf = (field: CatalogField) => {
    const value = row?.[field.name];
    if (value === null || value === undefined) return field.defaultValue ?? "";
    return String(value);
  };

  return (
    <ActionForm action={formAction} className="space-y-4">
      {state && !state.ok && state.fieldErrors && <Alert tone="error">{state.message}</Alert>}
      <input type="hidden" name="id" value={row?.id ?? ""} />
      {fields.map((field) =>
        field.type === "checkbox" ? (
          <label key={field.name} className="flex items-center gap-2 text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              name={field.name}
              defaultChecked={row ? Boolean(row[field.name]) : field.defaultValue !== "false"}
              className="h-4 w-4 rounded border-slate-300 accent-[var(--brand)]"
            />
            {field.label}
          </label>
        ) : (
          <Field
            key={field.name}
            label={field.label}
            hint={field.hint}
            required={field.required}
            error={state?.fieldErrors?.[field.name]}
          >
            {(props) =>
              field.type === "textarea" ? (
                <Textarea {...props} name={field.name} defaultValue={valueOf(field)} placeholder={field.placeholder} rows={3} />
              ) : field.type === "color" ? (
                <div className="flex items-center gap-2">
                  <input
                    {...props}
                    type="color"
                    name={field.name}
                    defaultValue={valueOf(field) || "#2563eb"}
                    className="h-10 w-16 cursor-pointer rounded-lg border border-slate-300 bg-white p-1"
                  />
                  <span className="text-xs text-slate-500">Used to tag this subject on cards.</span>
                </div>
              ) : (
                <Input
                  {...props}
                  name={field.name}
                  type={field.type === "number" ? "number" : "text"}
                  inputMode={field.type === "number" ? "numeric" : undefined}
                  defaultValue={valueOf(field)}
                  placeholder={field.placeholder}
                  required={field.required}
                />
              )
            }
          </Field>
        ),
      )}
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
