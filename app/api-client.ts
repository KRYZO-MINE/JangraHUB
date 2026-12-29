export async function api(data?: any, query = "") {
  const res = await fetch(
    "/api/shop" + query,
    data instanceof File
      ? { method: "POST", headers: { "X-JangraHub": "1" }, body: data }
      : data
        ? {
            method: "POST",
            headers: { "Content-Type": "application/json", "X-JangraHub": "1" },
            body: JSON.stringify(data),
            keepalive: data.action === "event",
          }
        : { cache: "no-store" },
  );
  const json: any = await res.json();
  if (!res.ok) throw Error(json.error || "Unable to load data. Try again.");
  return json;
}
export function session() {
  let id = sessionStorage.getItem("jh-session");
  if (!id) {
    id = crypto.randomUUID();
    sessionStorage.setItem("jh-session", id);
  }
  return id;
}
export function track(kind: string, detail = "") {
  try {
    let source = sessionStorage.getItem("jh-source");
    if (!source) {
      source =
        document.referrer && new URL(document.referrer).host !== location.host
          ? new URL(document.referrer).host
          : "Direct";
      sessionStorage.setItem("jh-source", source);
    }
    api({
      action: "event",
      session: session(),
      kind,
      detail: detail.slice(0, 120),
      source: source.slice(0, 90),
      device:
        innerWidth < 650 ? "Mobile" : innerWidth < 1024 ? "Tablet" : "Desktop",
    }).catch(() => {});
  } catch {}
}
