export function currentHash(): string {
  if (typeof window === "undefined") return "#/";
  return window.location.hash || "#/";
}

export function parseHash(hash: string): { path: string; id?: string } {
  const raw = (hash || "#/").replace(/^#/, "") || "/";
  const parts = raw.split("/").filter(Boolean);
  if (parts.length === 0) return { path: "/" };
  if (parts.length === 1) return { path: `/${parts[0]}` };
  if (parts[0] === "san-xuat" || parts[0] === "kho" || parts[0] === "qc" || parts[0] === "ke-toan") {
    return { path: `/${parts[0]}/${parts[1]}`, id: parts[2] };
  }
  return { path: `/${parts[0]}`, id: parts[1] };
}

export function go(href: string) {
  const next = href.startsWith("#") ? href : `#${href.startsWith("/") ? href : `/${href}`}`;
  const current = window.location.hash || "#/";
  if (current === next || (next === "#/" && (current === "#" || current === ""))) {
    window.dispatchEvent(new HashChangeEvent("hashchange"));
    return;
  }
  window.location.hash = next.slice(1);
}
