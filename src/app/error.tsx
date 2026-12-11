"use client";

import { ErrorView } from "@/components/error-view";

export default function RootError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <main id="main" className="px-4">
      <ErrorView retry={retry} digest={error.digest} />
    </main>
  );
}
