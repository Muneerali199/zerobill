import { ImageResponse } from "next/og";

export const alt = "OssVault — 408 open-source tools to kill your SaaS bills";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          backgroundColor: "#08080a",
          backgroundImage:
            "radial-gradient(circle at 85% 12%, rgba(250,204,21,0.22), transparent 42%), radial-gradient(circle at 8% 95%, rgba(250,204,21,0.10), transparent 40%)",
          color: "#fafafa",
          fontFamily: "Arial, Helvetica, sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: 48,
                height: 48,
                borderRadius: 14,
                backgroundColor: "#FACC15",
                color: "#08080a",
                fontSize: 26,
                fontWeight: 800,
              }}
            >
              O
            </div>
            <div style={{ display: "flex", fontSize: 30, fontWeight: 700, letterSpacing: -0.5 }}>
              Oss<span style={{ color: "#FACC15" }}>Vault</span>
            </div>
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              border: "1px solid rgba(250,204,21,0.4)",
              borderRadius: 999,
              padding: "10px 20px",
              fontSize: 18,
              fontWeight: 700,
              color: "#FACC15",
            }}
          >
            408 tools · 107 Docker snippets
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ display: "flex", flexDirection: "column", fontSize: 72, fontWeight: 800, letterSpacing: -2.5, lineHeight: 1.02 }}>
            Stop paying the
            <br />
            <span style={{ color: "#FACC15" }}>student SaaS tax.</span>
          </div>
          <div style={{ display: "flex", fontSize: 26, color: "#A1A1AA", lineHeight: 1.35, maxWidth: 900 }}>
            Verified open-source swaps for dev, AI, automation & daily life.
            Hardware-matched for your laptop. Export your whole stack as one docker-compose.yml.
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", borderTop: "1px solid rgba(255,255,255,0.12)", paddingTop: 22 }}>
          <div style={{ fontSize: 24, fontWeight: 700, color: "#fafafa" }}>ossvault.xyz</div>
          <div style={{ fontSize: 20, color: "#8F8F98" }}>
            Built by muneerali.com · @muneer.exec · github.com/Muneerali199/ossvault
          </div>
        </div>
      </div>
    ),
    size
  );
}
