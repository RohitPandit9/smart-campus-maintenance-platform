import { createServer, request } from "node:http";
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { setTimeout as wait } from "node:timers/promises";
import assert from "node:assert/strict";

async function until(test, label) {
  for (let i = 0; i < 160; i++) {
    if (await test()) return;
    await wait(80);
  }
  throw Error("Timed out awaiting " + label);
}

async function tab(port, errors) {
  const page = await (
    await fetch("http://127.0.0.1:" + port + "/json/new?about:blank", {
      method: "PUT",
    })
  ).json();
  const socket = new WebSocket(page.webSocketDebuggerUrl);
  await once(socket, "open");
  let id = 0;
  const callbacks = new Map();
  socket.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (
      msg.method === "Runtime.exceptionThrown" ||
      (msg.method === "Runtime.consoleAPICalled" && msg.params.type === "error")
    )
      errors.push(msg.method);
    if (msg.id) {
      callbacks.get(msg.id)?.(msg);
      callbacks.delete(msg.id);
    }
  };
  function send(method, params = {}) {
    return new Promise((ok, fail) => {
      callbacks.set(++id, (msg) =>
        msg.error ? fail(Error(method + " failed")) : ok(msg.result),
      );
      socket.send(JSON.stringify({ id, method, params }));
    });
  }
  await send("Runtime.enable");
  await send("Network.enable");
  await send("Network.setBlockedURLs", { urls: ["https://*"] });
  const run = async (expression) => {
    const result = await send("Runtime.evaluate", {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (result.exceptionDetails)
      throw Error("Browser evaluation failed at " + expression.slice(0, 20));
    return result.result.value;
  };
  const key = async (key, code) => {
    for (const type of ["keyDown", "keyUp"])
      await send("Input.dispatchKeyEvent", {
        type,
        key,
        code: key,
        windowsVirtualKeyCode: code,
        ...(code === 13 && type === "keyDown"
          ? { text: "\r", unmodifiedText: "\r" }
          : {}),
      });
  };
  return { send, run, key, socket };
}

export async function browserCheck(base, users, complaintId, photo) {
  const dir = mkdtempSync(join(tmpdir(), "campuscare-local-"));
  const errors = [],
    issues = [];
  let rotations = 0,
    offline = false,
    pending = 0;
  const server = createServer((req, res) => {
    if (req.url.startsWith("/api/")) {
      if (req.url === "/api/auth/refresh") {
        rotations++;
        if (offline) {
          res.writeHead(503);
          res.end();
          return;
        }
      }
      pending++;
      res.once("close", () => pending--);
      // Keep the original host and scheme for same-origin requests through this local reverse proxy.
      const upstream = request(
        base + req.url,
        { method: req.method, headers: req.headers },
        (r) => {
          if (r.statusCode >= 400 && r.statusCode !== 401)
            errors.push(req.url.split("?")[0] + " " + r.statusCode);
          res.writeHead(r.statusCode, r.headers);
          r.pipe(res);
        },
      );
      upstream.on("error", () => {
        res.writeHead(502);
        res.end();
      });
      req.pipe(upstream);
      return;
    }
    const asset = /^\/assets\/[\w.-]+\.(css|js|webp|png)$/.exec(req.url);
    const type = {
      css: "text/css",
      js: "application/javascript",
      webp: "image/webp",
      png: "image/png",
    };
    res.setHeader("Content-Type", asset ? type[asset[1]] : "text/html");
    res.end(readFileSync("dist-local" + (asset ? req.url : "/index.html")));
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const origin = "http://127.0.0.1:" + server.address().port;
  const chrome = spawn(
    process.env.CHROME_PATH ||
      "C:/Program Files/Google/Chrome/Application/chrome.exe",
    [
      "--headless",
      "--no-first-run",
      "--disable-background-networking",
      "--user-data-dir=" + dir,
      "--remote-debugging-port=0",
      "--remote-debugging-address=127.0.0.1",
      "about:blank",
    ],
    { stdio: "ignore" },
  );
  let main, second;
  try {
    await until(() => existsSync(join(dir, "DevToolsActivePort")), "Chrome");
    const port = readFileSync(join(dir, "DevToolsActivePort"), "utf8").split(
      "\n",
    )[0];
    main = await tab(port, errors);
    const { send, run, key } = main;
    async function visit(path, expected = path) {
      await send("Page.navigate", { url: origin + path });
      await wait(150);
      await until(
        () =>
          run(
            "location.pathname===" +
              JSON.stringify(expected) +
              ' && !!document.querySelector("h1,form,main")',
          ),
        path + " -> " + expected,
      );
      await until(() => pending === 0, "network");
      await wait(130);
    }
    async function check(path) {
      await send("Page.bringToFront");
      await visit(path);
      for (const width of [360, 390, 430, 768, 1024, 1366, 1920]) {
        await send("Emulation.setDeviceMetricsOverride", {
          width,
          height: 900,
          deviceScaleFactor: 1,
          mobile: false,
        });
        await wait(240);
        if (await run("document.documentElement.scrollWidth>innerWidth"))
          await wait(450);
        const layout = await run(
          '[innerWidth,document.documentElement.scrollWidth,document.body.innerText.length,document.querySelectorAll("[role=alert]").length]',
        );
        if (
          layout[0] !== width ||
          layout[1] > width ||
          layout[2] < 15 ||
          layout[3]
        ) {
          const offenders =
            await run(`[...document.querySelectorAll('main *')].filter(el=>
            el.getBoundingClientRect().right>innerWidth && !el.closest('.overflow-x-auto'))
            .slice(0,3).map(el=>[el.tagName,el.getAttribute('class')?.slice(0,50)])`);
          issues.push([path, width, layout, offenders]);
        }
      }
      console.log("Screen", path, "7 widths");
    }
    await visit("/admin", "/login");
    await check("/");
    await check("/login");
    await run('document.getElementById("login-email").focus()');
    await key("Tab", 9);
    assert.equal(await run("document.activeElement.id"), "login-password");
    await key("Enter", 13);
    await wait(120);
    await until(
      () =>
        run(
          '!!document.querySelector("[aria-invalid=true][aria-describedby]")',
        ),
      "keyboard validation",
    );
    await check("/register");
    async function login(role) {
      await run("localStorage.clear()");
      await visit("/login");
      for (const name of ["email", "password"]) {
        await run('document.getElementById("login-' + name + '").focus()');
        await send("Input.insertText", { text: users[role][name] });
      }
      await key("Enter", 13);
      await until(
        () => run('location.pathname==="/' + role + '"'),
        "login " + role,
      );
    }
    await login("student");
    await visit("/admin", "/student");
    await visit("/staff", "/student");
    for (const path of [
      "/student",
      "/student/report",
      "/student/complaints",
      "/student/complaints/" + complaintId,
    ]) {
      await check(path);
      if (path === "/student/report") {
        await run(`window.choose=(type,base64)=>{
          const file=new File([Uint8Array.from(atob(base64),c=>c.charCodeAt(0))],'qa.png',{type});
          const files=new DataTransfer();
          files.items.add(file);
          const input=document.querySelector('input[type=file]');
          input.files=files.files;
          input.dispatchEvent(new Event('change',{bubbles:true}));
        }`);
        for (const [type, bytes] of [
          ["image/gif", "AA=="],
          ["image/png", ""],
          ["image/png", "AA=="],
        ]) {
          await run(
            "choose(" +
              JSON.stringify(type) +
              "," +
              JSON.stringify(bytes) +
              ")",
          );
          await wait(150);
          assert.equal(
            await run('!!document.querySelector("main img[src^=data]")'),
            false,
          );
        }
        await run(
          'choose("image/png",' + JSON.stringify(photo.split(",")[1]) + ")",
        );
        await until(
          () => run('!!document.querySelector("main img[src^=data]")'),
          "image preview",
        );
        await run(
          'document.querySelector("[aria-label=\\"Remove attached image\\"]").click()',
        );
        await until(
          () => run('!!document.querySelector("input[type=file]")'),
          "image removal",
        );
      }
    }
    await until(
      () => run('!!document.querySelector("main img[src^=blob]")'),
      "authenticated image",
    );
    await visit("/student/complaints");
    await run(
      'document.querySelector("button[aria-label=\\"Next page\\"]").click()',
    );
    await until(
      () => run('document.body.innerText.includes("Page 2")'),
      "second page",
    );
    await run(
      'localStorage.setItem("campuscare_auth_token","expired-fixture")',
    );
    second = await tab(port, errors);
    await Promise.all(
      [main, second].map((t) =>
        t.send("Page.navigate", { url: origin + "/student" }),
      ),
    );
    await until(
      async () =>
        (
          await Promise.all(
            [main, second].map((t) =>
              t.run('!!document.querySelector("main h1")'),
            ),
          )
        ).every(Boolean) && rotations > 0,
      "two tabs",
    );
    await wait(300);
    assert.equal(rotations, 1);
    offline = true;
    await run(
      'localStorage.setItem("campuscare_auth_token","expired-fixture")',
    );
    await send("Page.reload");
    await until(
      () => run('document.body.innerText.includes("Could not restore")'),
      "transient refresh",
    );
    assert.ok(await run('!!localStorage.getItem("campuscare_refresh_token")'));
    offline = false;
    await run('document.querySelector("main button").click()');
    await until(() => run('!!document.querySelector("main h1")'), "recovery");
    console.log("Two-tab rotation and temporary outage recovery passed");
    await second.send("Page.navigate", { url: "about:blank" });
    await login("staff");
    await visit("/admin/users", "/staff");
    await check("/staff");
    await login("admin");
    for (const path of [
      "/admin",
      "/admin/analytics",
      "/admin/complaints",
      "/admin/departments",
      "/admin/users",
      "/admin/categories",
      "/admin/locations",
      "/admin/sla",
    ]) {
      await check(path);
      if (path === "/admin/departments") {
        await run('document.querySelector("button[aria-label^=Edit]").focus()');
        await key("Enter", 13);
        await until(
          () => run('!!document.querySelector("[role=dialog]")'),
          "dialog",
        );
        await key("Escape", 27);
        await until(
          () =>
            run(
              'document.activeElement.getAttribute("aria-label")?.startsWith("Edit")',
            ),
          "focus restore",
        );
      }
    }
    console.log(
      "Browser issues",
      JSON.stringify(issues.slice(0, 25)),
      "errors",
      errors,
    );
    assert.equal(issues.length + errors.length, 0);
  } catch (error) {
    console.log("Browser diagnostics", errors, issues.slice(0, 10));
    throw error;
  } finally {
    main?.socket.close();
    second?.socket.close();
    if (chrome.exitCode === null) {
      chrome.kill();
      await once(chrome, "close");
    }
    server.closeAllConnections();
    server.close();
    rmSync(dir, { recursive: true, force: true, maxRetries: 8 });
  }
}
