"use client";

import { BookOpen } from "lucide-react";
import { CatalogManager } from "@/components/admin/catalog-manager";
import { deleteSubject, saveSubject } from "../actions/catalog";

export type SubjectRowView = {
  id: string;
  name: string;
  code: string | null;
  color: string;
  sort_order: number;
  testCount: number;
};

export function SubjectsManager({ rows }: { rows: SubjectRowView[] }) {
  return (
    <CatalogManager
      noun="Subject"
      rows={rows}
      saveAction={saveSubject}
      deleteAction={deleteSubject}
      emptyIcon={<BookOpen className="h-10 w-10" />}
      deleteDescription={(row) =>
        row.testCount > 0
          ? `This subject has ${row.testCount} tests, so it can't be deleted until they are moved or deleted.`
          : "This subject has no tests. This cannot be undone."
      }
      fields={[
        { name: "name", label: "Name", required: true, placeholder: "Mathematics" },
        { name: "code", label: "Short code", hint: "Optional, e.g. MATH" },
        { name: "color", label: "Color", type: "color", defaultValue: "#2563eb" },
        { name: "sort_order", label: "Display order", type: "number", defaultValue: "0" },
      ]}
      columns={[
        {
          header: "Subject",
          cell: (r) => (
            <span className="flex items-center gap-2.5 font-medium text-slate-900">
              <span className="h-3 w-3 rounded-full" style={{ backgroundColor: r.color }} aria-hidden />
              {r.name}
              {r.code && <span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-normal text-slate-600">{r.code}</span>}
            </span>
          ),
        },
        { header: "Order", cell: (r) => <span className="text-slate-500">{r.sort_order}</span>, className: "w-20" },
        { header: "Tests", cell: (r) => r.testCount, className: "w-20" },
      ]}
    />
  );
}
