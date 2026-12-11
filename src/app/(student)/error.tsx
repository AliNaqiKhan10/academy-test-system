"use client";

import { ErrorView } from "@/components/error-view";

export default function StudentError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return <ErrorView retry={retry} digest={error.digest} homeHref="/dashboard" />;
}
