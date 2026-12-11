"use client";

import { GraduationCap } from "lucide-react";
import { CatalogManager } from "@/components/admin/catalog-manager";
import { deleteBatch, saveBatch } from "../actions/catalog";

export type ClassRowView = {
  id: string;
  name: string;
  description: string | null;
  sort_order: number;
  is_active: boolean;
  testCount: number;
  studentCount: number;
};

export function ClassesManager({ rows }: { rows: ClassRowView[] }) {
  return (
    <CatalogManager
      noun="Class"
      rows={rows}
      saveAction={saveBatch}
      deleteAction={deleteBatch}
      emptyIcon={<GraduationCap className="h-10 w-10" />}
      deleteDescription={(row) =>
        row.testCount > 0
          ? `This class has ${row.testCount} tests, so it can't be deleted until they are moved or deleted.`
          : `${row.studentCount} students will be left without a class. This cannot be undone.`
      }
      fields={[
        { name: "name", label: "Name", required: true, placeholder: "Class 9" },
        { name: "description", label: "Description", type: "textarea", placeholder: "Matric Part I" },
        { name: "sort_order", label: "Display order", type: "number", defaultValue: "0" },
        { name: "is_active", label: "Active", type: "checkbox", defaultValue: "true" },
      ]}
      columns={[
        {
          header: "Class",
          cell: (r) => (
            <div>
              <p className="font-medium text-slate-900">
                {r.name}
                {!r.is_active && (
                  <span className="ml-2 rounded bg-slate-200 px-1.5 py-0.5 text-xs font-normal text-slate-600">Inactive</span>
                )}
              </p>
              {r.description && <p className="text-xs text-slate-500">{r.description}</p>}
            </div>
          ),
        },
        { header: "Students", cell: (r) => r.studentCount, className: "w-24" },
        { header: "Tests", cell: (r) => r.testCount, className: "w-20" },
      ]}
    />
  );
}
