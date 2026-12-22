// Run after npm run build with Node 22+ and Chrome. Uses an isolated browser profile.
import { createServer } from "node:http";
import { readFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { once } from "node:events";

function fixtures() {
  localStorage.setItem("campuscare_auth_token", "fixture");
  const d = {
    id: "dep",
    name: "Electrical",
    active: true,
    categoryCount: 1,
    staffCount: 1,
    activeCategoryCount: 1,
    complaintCount: 2,
    openComplaintCount: 1,
    createdAt: "2026-01-01",
    updatedAt: "2026-02-01",
  };
  const person = {
    id: "s",
    role: "STAFF",
    name: "Test Technician",
    departmentId: "dep",
    active: true,
    designation: "Engineer",
  };
  const inactive = {
    ...d,
    id: "inactive",
    active: false,
    name: "Closed",
    staffCount: 0,
    complaintCount: 0,
    openComplaintCount: 0,
    categoryCount: 0,
    activeCategoryCount: 0,
  };
  let fail = true;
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
    send() {
      const path = this.url.pathname.split("/api").pop();
      const q = this.url.searchParams;
      const other = {
        ...person,
        id: "other",
        name: "Wrong Department",
        departmentId: "other",
      };
      let data = {
        "/users/me": {
          name: "Test Admin",
          role: "ADMIN",
          id: "a",
          active: true,
        },
        "/admin/departments": [d, inactive],
        "/admin/departments/dep": d,
        "/admin/departments/inactive": inactive,
        "/admin/staff": [person, other],
        "/admin/categories": [{ ...person, name: "Lighting" }, other],
        "/notifications": [],
      }[path];
      this.status = 200;
      if (path === "/admin/departments/missing") this.status = 404;
      if (path === "/admin/categories" && fail) {
        this.status = 503;
        fail = false;
      }
      if (
        path === "/complaints" &&
        q.get("departmentId") === "dep" &&
        q.has("page")
      ) {
        data = {
          content: [
            {
              id: "CMP-1",
              title: q.get("page") === "0" ? "Broken light" : "Second light",
              assignedTo: "s",
              priority: "HIGH",
              status: "SUBMITTED",
              createdAt: d.createdAt,
            },
          ],
          totalPages: 2,
        };
      }
      this.responseText = JSON.stringify({ data, message: "Fixture" });
      setTimeout(() => this.onloadend(), 5);
    }
  };
}

async function flow() {
  const wait = () => new Promise((resolve) => setTimeout(resolve, 35));
  const has = (s) => document.body.innerText.includes(s);
  const button = (s) =>
    [...document.querySelectorAll("button")].find(
      (b) => b.innerText.trim() === s,
    );
  const check = async (name, condition) => {
    for (let i = 0; i < 35 && !condition(); i++) await wait();
    if (!condition()) throw Error(name);
    document.body.dataset.steps =
      (document.body.dataset.steps || "") + " " + name;
  };
  try {
    await check("listing", () => has("Electrical"));
    document.querySelector('[aria-label="Edit Electrical"]').click();
    await check(
      "edit",
      () => has("Edit Department") && location.pathname.endsWith("departments"),
    );
    button("Cancel").click();
    await wait();
    button("Deactivate").click();
    await check("confirmation", () => has("Deactivate department?"));
    button("Cancel").click();
    await wait();
    const card = document.querySelector('a[href="/admin/departments/dep"]');
    card.scrollIntoView({ block: "center" });
    const rect = card.parentElement.parentElement.getBoundingClientRect();
    const target = document.elementFromPoint(rect.left + 35, rect.top + 35);
    if (target.closest("a") !== card) throw Error("card hit area");
    target.click();
    await check("overview", () => has("Last updated"));
    await check(
      "layout",
      () => document.documentElement.scrollWidth <= innerWidth,
    );
    button("Staff Members").click();
    await check(
      "staff-scope",
      () => has("Test Technician") && !has("Wrong Department"),
    );
    button("View").click();
    await check("staff-modal", () => has("Staff Details"));
    document.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    );
    await wait();
    button("Mapped Categories").click();
    await check("error", () => button("Retry"));
    button("Retry").click();
    await check(
      "category-scope",
      () => has("Lighting") && !has("Wrong Department"),
    );
    button("View").click();
    await check("category-modal", () => has("Category Details"));
    document.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    );
    await wait();
    button("Complaints").click();
    await check("complaints", () => has("Broken light"));
    button("Next").click();
    await check("pagination", () => has("Second light"));
    const select = document.querySelector('[aria-label="Complaint priority"]');
    select.value = "HIGH";
    select.dispatchEvent(new Event("change", { bubbles: true }));
    await check(
      "filter-reset",
      () => has("Broken light") && location.search.includes("HIGH"),
    );
    await check("detail-link", () =>
      document.querySelector('a[href="/admin/complaints/CMP-1"]'),
    );
    document.querySelector('a[href*="/admin/departments?q="]').click();
    await check(
      "back",
      () =>
        document.querySelector('[aria-label="Search departments"]')?.value ===
        "Elec",
    );
    function go(id) {
      history.pushState({}, "", "/admin/departments/" + id);
      window.dispatchEvent(new PopStateEvent("popstate"));
    }
    go("inactive");
    await check("inactive", () => button("Activate"));
    button("Staff Members").click();
    await check("empty", () => has("No staff assigned"));
    go("missing");
    await check("missing", () => has("Department not found"));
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
const profile = await mkdtemp(join(tmpdir(), "campuscare-dept-"));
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
      "http://127.0.0.1:" + server.address().port + "/admin/departments?q=Elec",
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
