"use client";

import { ErrorView } from "@/components/error-view";

export default function AdminError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return <ErrorView retry={retry} digest={error.digest} homeHref="/admin" />;
}
