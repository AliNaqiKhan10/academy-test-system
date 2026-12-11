import { ImageResponse } from "next/og";
import { brand } from "@/config/brand";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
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
          fontSize: 110,
          fontWeight: 700,
        }}
      >
        {brand.shortName.charAt(0).toUpperCase()}
      </div>
    ),
    size,
  );
}
