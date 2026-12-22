// AWC Mini Readings: serves the booking page and relays ntfy traffic.
// ntfy.sh now refuses posts sent straight from web pages, so the page talks to
// /api/ntfy/... on this same site and this Worker forwards it to ntfy.sh server-side.
const NTFY = "https://ntfy.sh";
const TOPIC = /^awc-readings-00c3312d17(-(alex|brady|joshua|devyn|brittney|list))?$/;
const PASS = ["title", "tags", "priority", "click", "content-type"];

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    // Tappable test link: /api/test/alex (or brady, joshua, devyn, brittney, list)
    const t = url.pathname.match(/^\/api\/test\/(alex|brady|joshua|devyn|brittney|list)$/);
    if (t) {
      const r = await fetch(`${NTFY}/awc-readings-00c3312d17-${t[1]}`, { method: "POST",
        headers: { title: "AWC test ping", tags: "crystal_ball" }, body: "If you see this, your booking pings work." });
      const ok = r.ok;
      return new Response(`<!doctype html><meta name=viewport content="width=device-width"><body style="font:20px system-ui;padding:32px;background:#140a30;color:#fff">
        <h2>${ok ? "Test ping sent ✦" : "Ping failed (" + r.status + ")"}</h2><p>${ok ? "Check the ntfy app on " + t[1] + "'s phone." : "Send Claude a screenshot of this page."}</p></body>`,
        { status: ok ? 200 : 502, headers: { "content-type": "text/html;charset=utf-8", "cache-control": "no-store" } });
    }
    if (!url.pathname.startsWith("/api/ntfy/")) return env.ASSETS.fetch(request);

    const rest = url.pathname.slice("/api/ntfy/".length);   // e.g. "awc-readings-...-alex" or ".../json"
    const [topic, ...tail] = rest.split("/");
    if (!TOPIC.test(topic)) return new Response("unknown topic", { status: 403 });
    const sub = tail.join("/");
    if (!["", "json", "sse"].includes(sub)) return new Response("not allowed", { status: 403 });
    if (request.method === "POST" && sub !== "") return new Response("not allowed", { status: 405 });
    if (!["GET", "POST"].includes(request.method)) return new Response("method not allowed", { status: 405 });

    const headers = new Headers();
    for (const h of PASS) { const v = request.headers.get(h); if (v) headers.set(h, v); }
    const init = { method: request.method, headers };
    if (request.method === "POST") init.body = await request.text();

    const upstream = await fetch(`${NTFY}/${topic}${sub ? "/" + sub : ""}${url.search}`, init);
    const out = new Headers({ "content-type": upstream.headers.get("content-type") || "text/plain", "cache-control": "no-store" });
    return new Response(upstream.body, { status: upstream.status, headers: out });
  },
};
