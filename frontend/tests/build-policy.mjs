import assert from "node:assert/strict";
import { policy, publicApi, hasLoopback } from "../build-policy.mjs";
import { readFileSync, readdirSync } from "node:fs";

for (const value of [
  undefined,
  "",
  "http://localhost:18080/api",
  "https://localhost/api",
  "https://127.0.0.2/api",
  "https://[::1]/api",
  "https://2130706433/api",
  "https://0x7f000001/api",
  "https://[::ffff:127.0.0.1]/api",
  "https://test.invalid/api",
  "https://localhost./api",
  "https://name:secret@localhost/api",
]) {
  assert.throws(() => publicApi(value));
}
const js = readdirSync("dist-local/assets")
  .filter((file) => file.endsWith(".js"))
  .map((file) => readFileSync("dist-local/assets/" + file, "utf8"))
  .join("\n");
assert.equal(hasLoopback(js, true), false);
assert.equal(hasLoopback('"http://localhost"'), true);
for (const path of ["src/data/users.js", "src/pages/auth/Login.jsx"]) {
  const seed = readFileSync(path, "utf8");
  for (const match of seed.matchAll(
    /(?:email|password)\s*:\s*['"]([^'"]{5,})/g,
  ))
    assert.ok(!js.includes(match[1]), "Seed literal detected");
}
assert.doesNotMatch(
  readFileSync("dist-local/index.html", "utf8"),
  /modulepreload[^>]+charts-/,
);
const context = {
  error(message) {
    throw Error(message);
  },
};
const inspect = (code) =>
  policy("/api", false).generateBundle.call(
    context,
    {},
    { entry: { type: "chunk", code, modules: {} } },
  );
assert.throws(() => inspect("http://localhost:18080/api"), /Loopback/);
assert.throws(() => inspect("/api -----BEGIN PRIVATE KEY"), /sensitive/);
console.log(
  "Build rejection, mock credentials, loopback, secret pattern and preload checks passed",
);
