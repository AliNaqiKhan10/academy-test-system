import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { brand } from "@/config/brand";

const RASTER = /\.(png|jpe?g|webp)$/i;

export type LogoFile = { bytes: Buffer; type: "png" | "jpeg" | "webp" };

/** The logo file from /public, or null when it is remote, an SVG or missing. */
export async function readLocalLogo(): Promise<LogoFile | null> {
  if (!brand.logoUrl.startsWith("/") || !RASTER.test(brand.logoUrl)) return null;
  try {
    const bytes = await readFile(join(process.cwd(), "public", brand.logoUrl));
    const lower = brand.logoUrl.toLowerCase();
    return { bytes, type: lower.endsWith(".png") ? "png" : lower.endsWith(".webp") ? "webp" : "jpeg" };
  } catch {
    return null;
  }
}

async function localLogo(): Promise<string | null> {
  const file = await readLocalLogo();
  return file && `data:image/${file.type};base64,${file.bytes.toString("base64")}`;
}

/**
 * Favicon / app icon: the academy logo when it is a local image, otherwise the
 * academy's initial on the brand color, so it rebrands automatically.
 */
export async function brandIcon(px: number, radius: number) {
  const logo = await localLogo();
  return new ImageResponse(
    logo ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={logo} width={px} height={px} alt="" />
    ) : (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: brand.primaryColor,
          color: "white",
          fontSize: Math.round(px * 0.62),
          fontWeight: 700,
          borderRadius: radius,
        }}
      >
        {brand.shortName.charAt(0).toUpperCase()}
      </div>
    ),
    { width: px, height: px },
  );
}
