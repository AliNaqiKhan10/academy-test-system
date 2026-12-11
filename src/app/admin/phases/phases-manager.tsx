"use client";

import { Layers } from "lucide-react";
import { CatalogManager } from "@/components/admin/catalog-manager";
import { deletePhase, savePhase } from "../actions/catalog";

export type PhaseRowView = {
  id: string;
  name: string;
  code: string | null;
  description: string | null;
  sort_order: number;
  testCount: number;
};

export function PhasesManager({ rows }: { rows: PhaseRowView[] }) {
  return (
    <CatalogManager
      noun="Phase"
      rows={rows}
      saveAction={savePhase}
      deleteAction={deletePhase}
      emptyIcon={<Layers className="h-10 w-10" />}
      deleteDescription={(row) =>
        row.testCount > 0
          ? `This phase has ${row.testCount} tests, so it can't be deleted until they are moved or deleted.`
          : "This phase has no tests. This cannot be undone."
      }
      fields={[
        { name: "name", label: "Name", required: true, placeholder: "Phase 1" },
        { name: "code", label: "Short code", hint: "Optional, e.g. T1", placeholder: "T1" },
        { name: "description", label: "Description", type: "textarea" },
        { name: "sort_order", label: "Display order", type: "number", hint: "Lower numbers appear first.", defaultValue: "0" },
      ]}
      columns={[
        { header: "Order", cell: (r) => <span className="text-slate-500">{r.sort_order}</span>, className: "w-16" },
        {
          header: "Phase",
          cell: (r) => (
            <div>
              <p className="font-medium text-slate-900">
                {r.name}
                {r.code && <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600">{r.code}</span>}
              </p>
              {r.description && <p className="text-xs text-slate-500">{r.description}</p>}
            </div>
          ),
        },
        { header: "Tests", cell: (r) => r.testCount, className: "w-20" },
      ]}
    />
  );
}
