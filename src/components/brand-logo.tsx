import Image from "next/image";
import { brand } from "@/config/brand";
import { cn } from "@/lib/utils";

/** Academy logo + name, driven by the white-label config. */
export function BrandLogo({ size = 36, showName = true, className }: { size?: number; showName?: boolean; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <Image
        src={brand.logoUrl}
        alt=""
        width={size}
        height={size}
        className={brand.logoUrl.endsWith(".svg") ? "rounded-lg" : "rounded-full"}
        unoptimized={brand.logoUrl.endsWith(".svg")}
        loading="eager"
      />
      {showName && (
        <span className="font-semibold leading-tight text-slate-900">
          <span className="hidden sm:inline">{brand.name}</span>
          <span className="sm:hidden">{brand.shortName}</span>
        </span>
      )}
    </span>
  );
}
