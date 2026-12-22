// Run from frontend after Maven test and npm run build:local. Never accepts a database or API URL.
import { spawn, execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { resolve } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";

const random = () => randomBytes(32).toString("hex");
const account = () => ({
  email: random().slice(0, 12) + "@example.invalid",
  password: random().slice(0, 20) + "Xa2!",
});
const admin = account(),
  staff = account(),
  otherStaff = account(),
  student = account(),
  outsider = account();
const root = resolve("../backend/target");
const reports = root + "/surefire-reports/";
const xml = readFileSync(
  reports + readdirSync(reports).find((f) => /^TEST-.*\.xml$/.test(f)),
  "utf8",
);
const cp = xml
  .match(/name="java.class.path" value="([^"]+)"/)[1]
  .replaceAll("&amp;", "&");
const work = root + "/isolated-" + random().slice(0, 10);
mkdirSync(work);
const env = {
  ...process.env,
  MYSQL_ROOT_PASSWORD: random(),
  MYSQL_DATABASE: "campuscare",
  MYSQL_USER: "qa_runner",
  MYSQL_PASSWORD: random(),
};
const docker = (...args) =>
  execFileSync("docker", args, {
    env,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
let container, java;
const stalled = process.argv.includes("--timeout-ai")
  ? createServer(() => {})
  : null;
const offlineAI = process.argv.includes("--offline-ai") || Boolean(stalled);
try {
  if (stalled) {
    stalled.listen(0, "127.0.0.1");
    await once(stalled, "listening");
  }
  container = docker(
    "run",
    "--rm",
    "-d",
    "--pull=never",
    "-p",
    "127.0.0.1::3306",
    "--tmpfs",
    "/var/lib/mysql:rw",
    "-e",
    "MYSQL_ROOT_PASSWORD",
    "-e",
    "MYSQL_DATABASE",
    "-e",
    "MYSQL_USER",
    "-e",
    "MYSQL_PASSWORD",
    "mysql:8.4",
    "--innodb-buffer-pool-size=64M",
  );
  assert.match(container, /^[a-f0-9]{64}$/);
  const port = docker("port", container, "3306/tcp").match(
    /^127\.0\.0\.1:(\d+)$/,
  )[1];
  for (let i = 0; i < 90; i++) {
    try {
      docker(
        "exec",
        container,
        "mysqladmin",
        "ping",
        "-h",
        "127.0.0.1",
        "--silent",
      );
      break;
    } catch {
      /* TCP listener is still starting. */
    }
    if (i === 89) throw Error("MySQL readiness timeout");
    await wait(1000);
  }
  const clean = Object.fromEntries(
    Object.entries(process.env).filter(([key]) =>
      /^(path|systemroot|windir|temp|tmp|java_home|userprofile|appdata|localappdata|comspec|pathext)$/i.test(
        key,
      ),
    ),
  );
  const javaPath = process.env.JAVA_HOME
    ? resolve(
        process.env.JAVA_HOME,
        "bin",
        process.platform === "win32" ? "java.exe" : "java",
      )
    : "java";
  java = spawn(
    javaPath,
    [
      "-Xms96m",
      "-Xmx384m",
      "-cp",
      cp,
      "com.campuscare.CampusCareBackendApplication",
    ],
    {
      cwd: work,
      windowsHide: true,
      env: {
        ...clean,
        SPRING_PROFILES_ACTIVE: "demo",
        PORT: "0",
        MYSQL_PORT: port,
        DB_USERNAME: env.MYSQL_USER,
        DB_PASSWORD: env.MYSQL_PASSWORD,
        DB_MIGRATION_USERNAME: env.MYSQL_USER,
        DB_MIGRATION_PASSWORD: env.MYSQL_PASSWORD,
        BOOTSTRAP_ADMIN_EMAIL: admin.email,
        BOOTSTRAP_ADMIN_PASSWORD: admin.password,
        JWT_SECRET: random(),
        CAMPUS_UPLOAD_DIR: work + "/uploads",
        DEMO_USERS_ENABLED: "false",
        COMPLAINTS_MAX_LIST_RESULTS: "2",
        SLA_SCHEDULER_ENABLED: "false",
        AI_ENABLED: "true",
        AI_TIMEOUT: stalled ? "1s" : "90s",
        SPRING_AI_OLLAMA_BASE_URL: stalled
          ? "http://127.0.0.1:" + stalled.address().port
          : offlineAI
            ? "http://127.0.0.1:1"
            : "http://127.0.0.1:11434",
      },
    },
  );
  let log = "";
  java.stdout.on("data", (chunk) => {
    log += chunk;
  });
  java.stderr.on("data", (chunk) => {
    log += chunk;
  });
  for (
    let i = 0;
    i < 120 && !log.includes("Bootstrap administrator account created");
    i++
  ) {
    if (java.exitCode !== null) break;
    await wait(1000);
  }
  const match = log.match(/Tomcat started on port (\d+)/);
  if (!match)
    throw Error(
      "Startup failed " + (log.match(/Caused by: [\w.]+/g) || []).join(" "),
    );
  const base = "http://127.0.0.1:" + match[1];
  console.log(
    "Isolated MySQL 8.4 startup",
    log.match(/Successfully applied \d+ migrations/)?.[0],
  );
  async function api(
    path,
    auth,
    data,
    expected = 200,
    method = data ? "POST" : "GET",
  ) {
    const start = Date.now();
    const response = await fetch(base + "/api" + path, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(auth ? { Authorization: "Bearer " + auth.token } : {}),
      },
      body: data ? JSON.stringify(data) : undefined,
      signal: AbortSignal.timeout(195000),
    });
    if (response.status !== expected)
      throw Error(
        method +
          " " +
          path.split("?")[0] +
          " expected " +
          expected +
          " got " +
          response.status,
      );
    if (path.startsWith("/ai/") || path.startsWith("/admin/analytics"))
      console.log(path.split("?")[0], Date.now() - start, "ms");
    if (expected !== 200) return;
    if (path.startsWith("/files/"))
      return Buffer.from(await response.arrayBuffer());
    return (await response.json()).data;
  }
  const login = (user) => api("/auth/login", null, user);
  const a = await login(admin);
  for (const person of [staff, otherStaff])
    await api("/admin/users", a, {
      ...person,
      role: "STAFF",
      name: "QA Technician",
      departmentId: "dept-electrical",
      designation: "Electrician",
    });
  for (const person of [student, outsider])
    await api("/auth/register", null, {
      ...person,
      name: "QA Student",
      course: "Computer Science",
    });
  const s = await login(student),
    x = await login(outsider),
    t = await login(staff),
    u = await login(otherStaff);
  for (const [role, auth] of [
    ["student", s],
    ["staff", t],
    ["admin", a],
  ])
    await api("/dashboard/" + role, auth);
  for (const auth of [s, t]) await api("/admin/users", auth, undefined, 403);
  await api("/dashboard/staff", s, undefined, 403);
  for (const view of [
    "departments",
    "staff",
    "users",
    "categories",
    "locations",
    "sla",
    "analytics",
  ])
    await api("/admin/" + view, a);
  console.log("Role checks, three dashboards, management reads passed");
  const image = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
    "base64",
  );
  const photo = "data:image/png;base64," + image.toString("base64");
  const draft = {
    title: "Tube Light Not Working in Lab",
    description:
      "One tube light in the lab has stopped working. Please replace the faulty tube light.",
  };
  const scope = {
    categoryId: "cat-electrical",
    buildingId: "bld-academic",
    locationId: "loc-1",
  };
  const analysis = await api("/ai/analyze-complaint", s, draft);
  console.log(
    "Live analysis",
    analysis.provider,
    analysis.summaryProvider,
    analysis.suggestedCategory,
    analysis.suggestedPriority,
    analysis.suggestedDepartment,
  );
  assert.equal(
    analysis.provider,
    offlineAI ? "RULE_BASED_FALLBACK" : "OLLAMA_DECISION_MODEL",
  );
  assert.equal(
    analysis.summaryProvider,
    offlineAI ? "RULE_BASED_FALLBACK" : "OLLAMA_CHAT_MODEL",
  );
  const complaint = await api("/complaints", s, {
    ...draft,
    ...scope,
    image: photo,
    priority: "HIGH",
  });
  const path = "/complaints/" + complaint.id;
  assert.equal(complaint.priority, "HIGH");
  const duplicates = await api("/ai/detect-duplicates", s, {
    ...draft,
    ...scope,
  });
  console.log(
    "Duplicate method",
    duplicates.method,
    duplicates.duplicates.length,
  );
  assert.ok(duplicates.duplicates.some((row) => row.id === complaint.id));
  assert.ok(image.equals(await api(complaint.image.slice(4), s)));
  await api(complaint.image.slice(4), x, undefined, 404);
  await api(path, x, undefined, 403);
  await api(path + "/comments", s, { text: "Reported by the owner" });
  await api(path + "/claim", t, {});
  await api(path + "/claim", u, {}, 400);
  await api(path + "/status", t, { status: "IN_PROGRESS" }, 200, "PATCH");
  await api(path + "/comments", t, { text: "Checking the light" });
  const resolved = await api(path + "/resolution", t, {
    note: "Replaced the light",
    evidenceImages: [photo],
  });
  assert.ok(image.equals(await api(resolved.resolution.image.slice(4), s)));
  await api(resolved.resolution.image.slice(4), x, undefined, 404);
  await api(path + "/verify", s, {});
  await api(path + "/feedback", s, { rating: 5, comment: "Verified repair" });
  await api(path + "/reopen", s, { reason: "The light failed again." });
  console.log("Complaint lifecycle and image permissions passed");
  for (let i = 0; i < 25; i++)
    await api("/complaints", s, {
      ...draft,
      ...scope,
      title: "QA fixture " + i,
      priority: "LOW",
    });
  for (const [url, auth] of [
    ["/complaints/my", s],
    ["/complaints", a],
  ]) {
    const result = await api(
      url + "?page=2&size=10&sortBy=createdAt&sortDir=desc",
      auth,
    );
    assert.equal(result.totalElements, 26);
    assert.equal(result.content.length, 6);
    const one = await api(
      url + "?page=0&size=1&search=Tube&priority=HIGH",
      auth,
    );
    assert.equal(one.content[0].id, complaint.id);
  }
  await api("/admin/analytics?buildingId=bld-academic&priority=LOW", a);
  console.log("Pagination and filters across 26 records passed");
  if (process.argv.includes("--browser")) {
    const { browserCheck } = await import("./browser-check.mjs");
    await browserCheck(base, { admin, staff, student }, complaint.id, photo);
  }
  const rotated = await api("/auth/refresh", null, {
    refreshToken: s.refreshToken,
  });
  await api("/auth/logout", null, { refreshToken: rotated.refreshToken });
  await api("/auth/refresh", null, { refreshToken: rotated.refreshToken }, 401);
  console.log("Rotation and logout passed");
} finally {
  stalled?.closeAllConnections();
  stalled?.close();
  if (java && java.exitCode === null) {
    java.kill();
    await once(java, "close");
  }
  if (/^[a-f0-9]{64}$/.test(container || ""))
    docker("stop", "-t", "5", container);
  rmSync(work, { recursive: true, force: true, maxRetries: 4 });
}
