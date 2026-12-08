import { ImageResponse } from "next/og";

export const alt = "Altura Nova – bokföring och redovisning";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        alignItems: "stretch",
        background: "#F7F6F2",
        color: "#353B78",
        display: "flex",
        height: "100%",
        padding: 48,
        width: "100%",
      }}
    >
      <div
        style={{
          background: "#353B78",
          borderRadius: 42,
          display: "flex",
          flex: 1,
          flexDirection: "column",
          justifyContent: "space-between",
          overflow: "hidden",
          padding: "54px 64px",
          position: "relative",
        }}
      >
        <div style={{ color: "#E8E9F8", display: "flex", fontSize: 23, fontWeight: 700, letterSpacing: 7, textTransform: "uppercase" }}>
          Altura Nova
        </div>
        <div style={{ color: "white", display: "flex", flexDirection: "column", maxWidth: 850 }}>
          <div style={{ display: "flex", fontSize: 74, fontWeight: 700, letterSpacing: -4, lineHeight: 1.02 }}>
            Bokföring och redovisning
          </div>
          <div style={{ color: "rgba(255,255,255,.68)", display: "flex", fontSize: 28, lineHeight: 1.35, marginTop: 24 }}>
            Ekonomiguider och Altura Nova Hub i förhandsversion.
          </div>
        </div>
        <div style={{ alignItems: "center", display: "flex", justifyContent: "space-between" }}>
          <div style={{ color: "rgba(255,255,255,.52)", display: "flex", fontSize: 21 }}>alturanova.se</div>
          <div style={{ background: "#E8E9F8", borderRadius: 999, display: "flex", height: 64, width: 176 }} />
        </div>
        <div style={{ border: "22px solid rgba(232,233,248,.13)", borderRadius: "50%", display: "flex", height: 280, position: "absolute", right: -80, top: -110, transform: "rotate(-12deg)", width: 420 }} />
      </div>
    </div>,
    size,
  );
}
