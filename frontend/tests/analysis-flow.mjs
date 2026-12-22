// Run after npm run build with Node 22+ and Chrome. Uses an isolated browser profile.
import { createServer } from "node:http";
import { readFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { once } from "node:events";

function fixtures() {
  localStorage.setItem("campuscare_auth_token", "fixture");
  window.calls = 0;
  window.uiErrors = 0;
  window.addEventListener("error", () => window.uiErrors++);
  window.addEventListener("unhandledrejection", () => window.uiErrors++);
  const report = console.error;
  console.error = (...args) => {
    window.uiErrors++;
    report(...args);
  };
  window.XMLHttpRequest = class {
    open(method, url) {
      this.url = new URL(url, location.href);
    }
    setRequestHeader() {}
    getAllResponseHeaders() {
      return "content-type: application/json";
    }
    addEventListener() {}
    onloadend = null;
    send() {
      const path = this.url.pathname.split("/api").pop();
      this.status = 200;
      let data =
        path === "/users/me"
          ? { id: "s", name: "Test User", role: "STUDENT", active: true }
          : [];
      if (path === "/admin/categories")
        data = [
          {
            id: "pipe",
            name: "Plumbing",
            active: true,
            departmentActive: true,
            departmentName: "Water Services",
          },
        ];
      if (path === "/admin/locations/buildings")
        data = [{ id: "hall", name: "Main Hall", active: true }];
      if (path === "/ai/detect-duplicates") {
        if (window.calls === 5) this.status = 503;
        data =
          window.calls === 4
            ? {
                method: "SEMANTIC_EMBEDDING",
                duplicates: [{ id: "CMP-2026-000007", status: "ASSIGNED" }],
              }
            : {
                method: window.calls === 2 ? "NOT_RUN" : "SEMANTIC_EMBEDDING",
                duplicates: [],
              };
      }
      if (path === "/ai/analyze-complaint") {
        const n = ++window.calls;
        if (n === 1) this.status = 503;
        data = {
          provider: n < 4 ? "RULE_BASED_FALLBACK" : "OLLAMA_DECISION_MODEL",
          summaryProvider:
            n === 2 ? "RULE_BASED_FALLBACK" : "OLLAMA_CHAT_MODEL",
          summary: n === 2 ? "Fallback text" : "The lab light failed.",
          suggestedCategory: "Electrical",
          suggestedPriority: "MEDIUM",
          suggestedDepartment: "Electrical Maintenance",
          categoryExplanation: "Light fixture",
          priorityExplanation: "One room",
          reviewRequired: n < 4,
        };
      }
      this.responseText = JSON.stringify({ data, message: "Test error" });
      setTimeout(() => this.onloadend(), path.startsWith("/ai/") ? 80 : 10);
    }
  };
}

async function flow() {
  const wait = () => new Promise((resolve) => setTimeout(resolve, 35));
  const has = (text) => document.body.innerText.includes(text);
  const check = async (name, condition) => {
    for (let i = 0; i < 35 && !condition(); i++) await wait();
    if (!condition()) throw Error(name);
    document.body.dataset.steps =
      (document.body.dataset.steps || "") + " " + name;
  };
  try {
    await check("initial", () => has("Analyze with AI"));
    const card = document.querySelector(
      'aside[aria-labelledby="analysis-title"]',
    );
    const action = card.querySelector("button");
    const analyze = () => action.click();
    const complete = () =>
      !action.disabled && action.innerText === "Re-analyze";
    await check("header", () =>
      card.innerText.includes("Intelligent complaint analysis"),
    );
    analyze();
    await check("invalid", () => has("Enter a title") && !window.calls);
    for (const id of ["title", "description"]) {
      const el = document.getElementById(id);
      Object.getOwnPropertyDescriptor(
        Object.getPrototypeOf(el),
        "value",
      ).set.call(el, "Tube light not working in lab");
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }
    await wait();
    await check("manual", () => !window.calls);
    for (const [id, value] of [
      ["category", "pipe"],
      ["building", "hall"],
      ["priority", "HIGH"],
    ]) {
      const el = document.getElementById(id);
      el.value = value;
      el.dispatchEvent(new Event("change", { bubbles: true }));
      await wait();
    }
    analyze();
    await check("loading", () => action.disabled);
    await check(
      "retry",
      () =>
        complete() &&
        window.calls === 1 &&
        card.querySelector('[role="alert"]'),
    );
    analyze();
    await check(
      "fallback",
      () =>
        complete() &&
        has("Rule-based fallback") &&
        has("AI summary unavailable") &&
        !has("Fallback text"),
    );
    await check("no-eligible", () => has("No matching complaints found."));
    analyze();
    await check(
      "mixed",
      () =>
        complete() &&
        has("Partial AI analysis") &&
        has("The lab light failed.") &&
        has("Rule-based fallback"),
    );
    await check("empty", () => has("No matching complaints found."));
    const toggle = card.querySelector("details summary");
    await check(
      "collapsed",
      () => !toggle.parentElement.open && !has("Light fixture"),
    );
    toggle.click();
    await check("reasons", () => has("Light fixture") && has("One room"));
    toggle.click();
    await check("close", () => !has("Light fixture"));
    analyze();
    await check(
      "success",
      () =>
        complete() &&
        [
          "AI Summary",
          "AI Recommendations",
          "Electrical Maintenance",
          "Medium",
          "Review AI recommendations before submitting.",
        ].every((text) => card.innerText.includes(text)),
    );
    await check(
      "provider-free",
      () => !/ollama|qwen|nomic|d1-omni/i.test(card.textContent),
    );
    await check(
      "matches",
      () =>
        has("CMP-2026-000007") &&
        has("ASSIGNED") &&
        !has("No matching complaints found."),
    );
    await check(
      "layout",
      () =>
        document.documentElement.scrollWidth <= innerWidth &&
        card.scrollWidth <= card.clientWidth,
    );
    analyze();
    await check(
      "duplicate-error",
      () =>
        complete() &&
        has("Check failed.") &&
        !has("No matching complaints found."),
    );
    await check(
      "preserved",
      () =>
        document.querySelector("#priority").value === "HIGH" &&
        document.querySelector("#category").value === "pipe" &&
        document.querySelector("#building").value === "hall" &&
        has("Responsible department: Water Services"),
    );
    await check("console", () => window.uiErrors === 0);
    document.body.dataset.width = innerWidth;
    document.body.dataset.result = "PASS";
  } catch (e) {
    document.body.dataset.result = "FAIL " + e.message;
  }
  if (parent !== window)
    parent.postMessage({ ...document.body.dataset }, location.origin);
}

const output = process.env.TEST_DIST || "dist-local";
const index = await readFile(output + "/index.html", "utf8");
const size = process.argv[2] || "1280,900";
const [width, height] = size.split(",").map(Number);
const server = createServer(async (req, res) => {
  const file = req.url.match(/^\/assets\/[\w.-]+\.(css|js)$/);
  if (file) {
    res.setHeader(
      "Content-Type",
      file[1] === "css" ? "text/css" : "text/javascript",
    );
    return res.end(await readFile(output + req.url));
  }
  res.setHeader("Content-Type", "text/html");
  if (req.url === "/viewport") {
    return res.end(`<body style="margin:0"><script>
      addEventListener('message', event => {
        if (event.origin !== location.origin || !event.data.result) return;
        Object.assign(document.body.dataset, event.data);
        if (+event.data.width !== ${width}) document.body.dataset.result = 'FAIL viewport';
      });
    </script><iframe style="border:0" width="${width}" height="${height}" src="/student/report"></iframe>`);
  }
  res.end(
    index
      .replace("<head>", "<head><script>(" + fixtures + ")()</script>")
      .replace("</body>", "<script>(" + flow + ")()</script></body>"),
  );
});
server.listen(0, "127.0.0.1");
await once(server, "listening");
const profile = await mkdtemp(join(tmpdir(), "campuscare-ai-"));
try {
  const chrome = spawn(
    process.env.CHROME_PATH ||
      "C:/Program Files/Google/Chrome/Application/chrome.exe",
    [
      "--headless",
      "--no-first-run",
      "--disable-background-networking",
      "--user-data-dir=" + profile,
      "--virtual-time-budget=9000",
      "--window-size=" + size,
      "--dump-dom",
      "http://127.0.0.1:" + server.address().port + "/viewport",
    ],
  );
  let html = "";
  chrome.stdout.on("data", (chunk) => {
    html += chunk;
  });
  chrome.stderr.resume();
  await once(chrome, "close");
  console.log(html.match(/<body[^>]*>/)?.[0]);
  if (!html.includes('data-result="PASS"')) process.exitCode = 1;
} finally {
  server.close();
  await rm(profile, { recursive: true, force: true, maxRetries: 4 });
}
