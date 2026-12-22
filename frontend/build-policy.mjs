import { isIP } from "node:net";

export function publicApi(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw Error("Set an explicit HTTPS VITE_API_BASE_URL ending in /api.");
  }
  const host = url.hostname.replace(/\.$/, "");
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    !/^\/api\/?$/.test(url.pathname) ||
    !host.includes(".") ||
    isIP(host) ||
    host.includes(":") ||
    /(^|\.)(localhost|local|invalid|example|test|internal|example\.(com|net|org))$/i.test(
      host,
    ) ||
    !/^[a-z0-9.-]+$/i.test(host)
  ) {
    throw Error(
      "A public HTTPS DNS origin and /api path are required. No credentials, IP literals or query strings.",
    );
  }
  return url.origin + "/api";
}

// React Router and Axios use the bare origin as a URL parsing base outside browsers.
// Allow only their exact literal in compiled code. Application modules get no exception.
export function hasLoopback(code, compiled = false) {
  const target = compiled
    ? code.replace(/(["'])http:\/\/localhost\1/g, '""')
    : code;
  return /(?:https?|wss?):\/\/(?:[\w.-]*localhost\b|127\.|0\.0\.0\.0|\[::1\])/i.test(
    target,
  );
}

export function policy(api, local) {
  return {
    name: "campuscare-release-checks",
    enforce: "post",
    transform(code, id) {
      if (
        !local &&
        !id.includes("/node_modules/") &&
        id.includes("/src/") &&
        hasLoopback(code)
      ) {
        this.error("Loopback URL in application module: " + id);
      }
    },
    generateBundle(_, bundle) {
      const chunks = Object.values(bundle).filter(
        (item) => item.type === "chunk",
      );
      const js = chunks.map((c) => c.code).join("\n");
      if (!js.includes(api))
        this.error("Effective API configuration missing from output.");
      if (hasLoopback(js, true))
        this.error("Loopback address detected in public output.");
      if (
        chunks.some((c) =>
          Object.keys(c.modules).some((id) =>
            /\/src\/(?:data\/|services\/mock\/|utils\/mockAi)/.test(id),
          ),
        ) ||
        /-----BEGIN .*PRIVATE KEY|sk-[\w-]{30,}|AKIA[A-Z0-9]{16}|cloudinary:\/\/[^\s]+@/.test(
          js,
        )
      )
        this.error(
          "Mock module or sensitive pattern detected. Inspect source before release.",
        );
      if (local) return;
      const csp = [
        "default-src 'self'",
        "script-src 'self'",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com",
        "img-src 'self' blob: data: https://images.unsplash.com https://res.cloudinary.com",
        "connect-src 'self' " + new URL(api).origin,
        "frame-ancestors 'none'",
        "base-uri 'none'",
        "object-src 'none'",
        "form-action 'self'",
      ].join("; ");
      this.emitFile({
        type: "asset",
        fileName: "_headers",
        source: [
          "/*",
          "  Content-Security-Policy: " + csp,
          "  X-Content-Type-Options: nosniff",
          "  X-Frame-Options: DENY",
          "  Referrer-Policy: no-referrer",
          "  Permissions-Policy: camera=(), microphone=(), geolocation=()",
          "",
        ].join("\n"),
      });
    },
  };
}
