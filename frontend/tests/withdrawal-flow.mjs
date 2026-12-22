// Run after npm run build with Node 22+ and Chrome. Uses an isolated browser profile.
import { createServer } from "node:http";
import { readFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { once } from "node:events";

function fixtures() {
  localStorage.setItem("campuscare_auth_token", "fixture");
  const at = "2026-01-01T00:00:00Z";
  const item = {
    id: "CMP-2026-000001",
    title: "Lab light",
    status: "ASSIGNED",
    reportedBy: "s",
    priority: "MEDIUM",
    createdAt: at,
    updatedAt: at,
    comments: [],
    statusHistory: [{ status: "ASSIGNED", at }],
  };
  window.calls = 0;
  window.XMLHttpRequest = class {
    open(method, url) {
      this.url = new URL(url, location.href);
      this.method = method;
    }
    setRequestHeader() {}
    getAllResponseHeaders() {
      return "content-type: application/json";
    }
    addEventListener() {}
    onloadend = null;
    send(body) {
      const path = this.url.pathname.split("/api").pop();
      this.status = 200;
      let data =
        path === "/users/me"
          ? { id: "s", name: "Test User", role: "STUDENT", active: true }
          : [];
      if (path === "/complaints/" + item.id) data = item;
      if (
        path === "/complaints/" + item.id + "/withdraw" &&
        this.method === "POST"
      ) {
        window.calls++;
        const request = JSON.parse(body);
        if (
          window.calls === 1 ||
          request.reason !== "OTHER" ||
          request.details !== "Wrong building"
        ) {
          this.status = 400;
        } else {
          item.status = "WITHDRAWN";
          item.statusHistory.push({
            status: item.status,
            at,
            note: "Other: " + request.details,
          });
          data = item;
        }
      }
      this.responseText = JSON.stringify({ data, message: "Please retry" });
      setTimeout(() => this.onloadend(), 10);
    }
  };
}

async function flow() {
  const wait = () => new Promise((resolve) => setTimeout(resolve, 35));
  const button = (label) =>
    [...document.querySelectorAll("button")].find(
      (b) => b.innerText.trim() === label,
    );
  const confirm = () => button("Confirm withdrawal");
  const check = async (name, condition) => {
    for (let i = 0; i < 35 && !condition(); i++) await wait();
    if (!condition()) throw Error(name);
    document.body.dataset.steps =
      (document.body.dataset.steps || "") + " " + name;
  };
  try {
    await check("owner", () => button("Withdraw Complaint"));
    button("Withdraw Complaint").click();
    await check("required", () => confirm()?.disabled);
    button("Cancel").click();
    await check("cancel", () => !confirm() && !window.calls);
    button("Withdraw Complaint").click();
    await wait();
    const select = document.querySelector("#withdraw-reason");
    select.value = "OTHER";
    select.dispatchEvent(new Event("change", { bubbles: true }));
    await check(
      "other-required",
      () => document.querySelector("#withdraw-details") && confirm().disabled,
    );
    const area = document.querySelector("#withdraw-details");
    Object.getOwnPropertyDescriptor(
      HTMLTextAreaElement.prototype,
      "value",
    ).set.call(area, "Wrong building");
    area.dispatchEvent(new Event("input", { bubbles: true }));
    await wait();
    confirm().click();
    await check("error", () => button("Refresh complaint"));
    confirm().click();
    await check("withdrawn", () =>
      document.body.innerText.includes("Withdrawn by the reporting student"),
    );
    await check(
      "history",
      () =>
        document.body.innerText.includes("Other: Wrong building") &&
        !button("Withdraw Complaint") &&
        window.calls === 2,
    );
    await check(
      "layout",
      () => document.documentElement.scrollWidth <= innerWidth,
    );
    document.body.dataset.result = "PASS";
  } catch (e) {
    document.body.dataset.result = "FAIL " + e.message;
  }
}

const output = process.env.TEST_DIST || "dist-local";
const index = await readFile(output + "/index.html", "utf8");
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
  res.end(
    index
      .replace("<head>", "<head><script>(" + fixtures + ")()</script>")
      .replace("</body>", "<script>(" + flow + ")()</script></body>"),
  );
});
server.listen(0, "127.0.0.1");
await once(server, "listening");
const profile = await mkdtemp(join(tmpdir(), "campuscare-withdraw-"));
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
      "--window-size=" + (process.argv[2] || "1280,900"),
      "--dump-dom",
      "http://127.0.0.1:" +
        server.address().port +
        "/student/complaints/CMP-2026-000001",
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
