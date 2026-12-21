"use client";

export type SkeletonVariant = "dashboard" | "table" | "detail";

function Line({ w }: { w?: string }) {
  return <span className="sk sk-line" style={w ? { width: w } : undefined} />;
}

function repeat(n: number) {
  return Array.from({ length: n }, (_, i) => i);
}

export function PageSkeleton({ variant }: { variant: SkeletonVariant }) {
  if (variant === "dashboard") {
    return (
      <div className="skeleton-page" role="status" aria-busy="true" aria-label="Đang tải dữ liệu">
        <div className="kpi-row">
          {repeat(4).map((i) => (
            <div key={i} className="panel sk-card">
              <Line w="40%" />
              <span className="sk sk-value" style={{ width: "48%" }} />
              <Line w="65%" />
            </div>
          ))}
        </div>
        <section className="panel vantus-card sk-panel">
          <Line w="30%" />
          <span className="sk sk-scene" />
        </section>
        <div className="grid-2">
          <section className="panel vantus-card sk-panel">
            <Line w="35%" />
            <div className="sk-gauge-block">
              <span className="sk sk-circle sk-gauge" />
              <div className="sk-legend">
                {repeat(4).map((i) => (
                  <span key={i} className="sk sk-legend-item" />
                ))}
              </div>
            </div>
          </section>
          <section className="panel vantus-card sk-panel">
            <Line w="35%" />
            <div className="sk-funnel">
              {["100%", "84%", "68%", "52%"].map((w, i) => (
                <div key={i} className="sk-funnel-row">
                  <span className="sk sk-funnel-dot" />
                  <span className="sk sk-trap" style={{ width: w }} />
                </div>
              ))}
            </div>
          </section>
        </div>
        <div className="grid-2">
          {repeat(2).map((p) => (
            <section key={p} className="panel vantus-card sk-panel">
              <Line w="38%" />
              {repeat(5).map((i) => (
                <div key={i} className="sk-row">
                  <Line w="28%" />
                  <span className="sk sk-bar" />
                </div>
              ))}
            </section>
          ))}
        </div>
      </div>
    );
  }

  if (variant === "detail") {
    return (
      <div className="skeleton-page" role="status" aria-busy="true" aria-label="Đang tải dữ liệu">
        <section className="panel vantus-card sk-hero">
          <div className="sk-hero-copy">
            <Line w="14%" />
            <Line w="40%" />
            <Line w="26%" />
          </div>
          <div className="record-meta">
            {repeat(6).map((i) => (
              <div key={i} className="sk-attr">
                <Line w="45%" />
                <Line w="72%" />
              </div>
            ))}
          </div>
        </section>
        <div className="kpi-row">
          {repeat(4).map((i) => (
            <div key={i} className="panel sk-card">
              <Line w="42%" />
              <span className="sk sk-value" style={{ width: "55%" }} />
              <Line w="60%" />
            </div>
          ))}
        </div>
        <div className="grid-2">
          {repeat(2).map((p) => (
            <section key={p} className="panel vantus-card sk-panel">
              <Line w="36%" />
              {repeat(6).map((i) => (
                <div key={i} className="sk-row">
                  <span className="sk sk-circle sk-dot" />
                  <Line w="62%" />
                </div>
              ))}
            </section>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="skeleton-page" role="status" aria-busy="true" aria-label="Đang tải dữ liệu">
      <div className="sk-page-head">
        <Line w="34%" />
        <Line w="22%" />
      </div>
      <div className="kpi-row">
        {repeat(4).map((i) => (
          <div key={i} className="panel sk-card">
            <Line w="45%" />
            <span className="sk sk-value" style={{ width: "40%" }} />
            <Line w="58%" />
          </div>
        ))}
      </div>
      <section className="panel vantus-card sk-panel sk-table">
        <div className="sk-toolbar">
          <span className="sk sk-pill" style={{ width: "12rem" }} />
          <span className="sk sk-pill" style={{ width: "8rem" }} />
          <span className="sk sk-pill" style={{ width: "5rem" }} />
          <span className="sk sk-pill" style={{ width: "5.5rem" }} />
        </div>
        <div className="sk-table-head">
          {repeat(5).map((i) => (
            <Line key={i} w="70%" />
          ))}
        </div>
        {repeat(8).map((i) => (
          <div key={i} className="sk-table-row">
            {[46, 70, 78, 52, 40].map((w, j) => (
              <Line key={j} w={`${w}%`} />
            ))}
          </div>
        ))}
      </section>
    </div>
  );
}

export function FactoryFloorSkeleton() {
  return (
    <div className="factory" role="status" aria-busy="true" aria-label="Đang tải dữ liệu">
      <div className="factory-top">
        <div className="sk-stack" style={{ width: "40%" }}>
          <Line w="35%" />
          <Line w="70%" />
        </div>
        <div className="sk-toolbar">
          <span className="sk sk-pill" style={{ width: "6rem" }} />
          <span className="sk sk-pill" style={{ width: "6rem" }} />
        </div>
      </div>
      <div className="factory-body">
        {repeat(4).map((i) => (
          <div key={i} className="factory-card sk-stack">
            <Line w="32%" />
            <span className="sk sk-title" style={{ width: i === 2 ? "55%" : "80%" }} />
            {i === 3 ? <Line w="100%" /> : null}
          </div>
        ))}
        <div className="factory-actions">
          <span className="sk sk-action" />
          <span className="sk sk-action" />
        </div>
      </div>
    </div>
  );
}
