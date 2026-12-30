import { ImageResponse } from "next/og";
import { site } from "@/content/site";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = site.name;

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", gap: 24, padding: 80, background: "#0b1b26", color: "#fff" }}>
        <div style={{ display: "flex", fontSize: 30, color: "#22d3e6" }}>{site.name}</div>
        <div style={{ display: "flex", fontSize: 64, lineHeight: 1.2 }}>{site.tagline}</div>
      </div>
    ),
    size,
  );
}
