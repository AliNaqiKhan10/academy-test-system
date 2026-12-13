"use client";

import { Download, Printer } from "lucide-react";
import { Button, buttonClasses } from "@/components/ui/button";

/** Download a real PDF file, or print / "Save as PDF" from the browser. */
export function ResultCardActions({ pdfHref }: { pdfHref: string }) {
  return (
    <div className="flex flex-wrap gap-2 print:hidden">
      <a href={pdfHref} className={buttonClasses("primary")} download>
        <Download className="h-4 w-4" aria-hidden />
        Download PDF
      </a>
      <Button variant="outline" onClick={() => window.print()}>
        <Printer className="h-4 w-4" aria-hidden />
        Print
      </Button>
    </div>
  );
}
