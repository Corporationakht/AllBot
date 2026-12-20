import test from "node:test";
import assert from "node:assert/strict";
import { assertPublicUrl, isPrivateIp, cliEnv } from "../src/security.mjs";
import { importBackup } from "../src/platform.mjs";

test("SSRF guard blocks private/local/metadata", async () => {
  for (const u of ["http://127.0.0.1/admin", "http://localhost:8787", "http://169.254.169.254/latest",
                   "http://10.0.0.5", "http://192.168.1.1", "file:///etc/passwd"]) {
    await assert.rejects(() => assertPublicUrl(u, { resolveDns: false }), /Blocked|Only/);
  }
  await assertPublicUrl("https://example.com", { resolveDns: false });
  assert.equal(isPrivateIp("172.16.0.1"), true);
  assert.equal(isPrivateIp("8.8.8.8"), false);
});

test("CLI env strips server secrets", () => {
  const env = cliEnv({}, { PATH: "/bin", HOME: "/home/u", CLERK_SECRET_KEY: "x",
    ALLBOT_TOKEN: "y", VAPID_PRIVATE_KEY: "z", MY_API_KEY: "k", LANG: "id" });
  assert.equal(env.PATH, "/bin");
  assert.equal(env.CLERK_SECRET_KEY, undefined);
  assert.equal(env.ALLBOT_TOKEN, undefined);
  assert.equal(env.MY_API_KEY, undefined);
});

test("backup import strips executable bot fields and bad history keys", () => {
  const data = importBackup({ app: "allbot",
    bots: [{ name: "X", engine: "mock", args: ["--evil"], env: { A: "1" }, workspace: "/etc" }],
    histories: { "../../evil": [{ text: "x" }], chief: [{ text: "ok" }] } });
  assert.equal(data.bots[0].args, undefined);
  assert.equal(data.bots[0].env, undefined);
  assert.equal(data.bots[0].workspace, undefined);
  assert.deepEqual(Object.keys(data.histories), ["chief"]);
});
