import { ImageResponse } from "next/og";
import { brand } from "@/config/brand";

// Favicon generated from the brand color and initial, so it rebrands automatically.
export const size = { width: 64, height: 64 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: brand.primaryColor,
          color: "white",
          fontSize: 40,
          fontWeight: 700,
          borderRadius: 14,
        }}
      >
        {brand.shortName.charAt(0).toUpperCase()}
      </div>
    ),
    size,
  );
}
