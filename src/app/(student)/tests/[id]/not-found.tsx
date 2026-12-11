import Link from "next/link";
import { SearchX } from "lucide-react";
import { buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/misc";

export default function TestNotFound() {
  return (
    <EmptyState
      icon={<SearchX className="h-10 w-10" />}
      title="Test not found"
      description="This test may have been removed, or it isn't scheduled for your class."
      action={
        <Link href="/dashboard" className={buttonClasses("primary")}>
          Back to my tests
        </Link>
      }
    />
  );
}
