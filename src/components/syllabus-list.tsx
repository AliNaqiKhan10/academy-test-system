import { cn, isRtlText } from "@/lib/utils";

/** Syllabus topics; Urdu/Arabic topics render right-to-left in a Nastaliq font. */
export function SyllabusList({
  topics,
  className,
  numbered = false,
}: {
  topics: string[];
  className?: string;
  numbered?: boolean;
}) {
  if (topics.length === 0) {
    return <p className={cn("text-sm italic text-slate-500", className)}>Syllabus to be announced.</p>;
  }
  const allRtl = topics.every(isRtlText);
  const List = numbered ? "ol" : "ul";
  return (
    <List
      className={cn("flex flex-wrap gap-1.5", allRtl && "flex-row-reverse", className)}
      aria-label="Syllabus topics"
    >
      {topics.map((topic, index) => {
        const rtl = isRtlText(topic);
        return (
          <li
            key={`${index}-${topic}`}
            dir={rtl ? "rtl" : "ltr"}
            lang={rtl ? "ur" : undefined}
            className={cn(
              "rounded-md bg-slate-100 px-2 py-1 text-sm text-slate-700",
              rtl && "font-urdu text-[0.95rem]",
            )}
          >
            {numbered && <span className="me-1 text-slate-400">{index + 1}.</span>}
            {topic}
          </li>
        );
      })}
    </List>
  );
}
