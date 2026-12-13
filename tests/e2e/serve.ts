import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { baseURL, fixtureAdminKey, fixtureURL, syncPort, syncURL, webPort } from "./settings";
import { startSupabaseFixture } from "./supabase-fixture";

async function run() {
  const root = process.cwd();
  mkdirSync(".next", { recursive: true });
  const workdir = mkdtempSync(join(root, ".next", "playwright-"));
  const dataDirectory = join(workdir, "sync-data");
  let fixture: Awaited<ReturnType<typeof startSupabaseFixture>>;
  try {
    for (const path of ["app", "components", "lib", "public", "sync-server", "types",
      "package.json", "package-lock.json", "next.config.ts", "postcss.config.mjs", "proxy.ts", "tsconfig.json"]) {
      cpSync(path, join(workdir, path), { recursive: true });
    }
    const modules = spawnSync("cp", ["-al", join(root, "node_modules"), join(workdir, "node_modules")], { stdio: "inherit" });
    if (modules.status !== 0) throw new Error("Could not create the isolated Playwright dependency tree.");
    fixture = await startSupabaseFixture();
  } catch (error) {
    rmSync(workdir, { force: true, recursive: true });
    throw error;
  }
  const processes: ChildProcess[] = [];
  let stopping = false;
  const env = {
    ...process.env,
    NEXT_TELEMETRY_DISABLED: "1",
    NEXT_PUBLIC_APP_URL: baseURL,
    NEXT_PUBLIC_SUPABASE_URL: fixtureURL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "loopback-test-public",
    SUPABASE_SECRET_KEY: fixtureAdminKey,
    NEXT_PUBLIC_SYNC_SERVER_URL: syncURL.replace("http:", "ws:"),
    SYNC_SERVER_INTERNAL_URL: syncURL,
    SYNC_HOST: "127.0.0.1",
    SYNC_PORT: String(syncPort),
    SYNC_ALLOWED_ORIGINS: baseURL,
    SYNC_TICKET_SECRET: "loopback-test-ticket-secret-at-least-32-characters",
    SYNC_DATA_DIR: dataDirectory,
    GOOGLE_GEMINI_BASE_URL: "https://generativelanguage.googleapis.com",
    GEMINI_API_KEY: "loopback-test-only",
    GOOGLE_API_KEY: "",
    GEMINI_MODEL: "gemini-fixture",
  };

  function stop(code: number) {
    if (stopping) return;
    stopping = true;
    void (async () => {
      fixture.closeAllConnections();
      fixture.close();
      await Promise.all(processes.map(async (child) => {
        if (child.exitCode !== null || child.signalCode !== null || !child.pid) return;
        const exited = new Promise<void>((done) => child.once("exit", () => done()));
        child.kill("SIGTERM");
        await Promise.race([exited, delay(2500, undefined, { ref: false })]);
        if (child.exitCode === null && child.signalCode === null) child.kill("SIGKILL");
      }));
      rmSync(workdir, { force: true, recursive: true });
      process.exitCode = code;
    })();
  }

  function start(args: string[], override: Partial<NodeJS.ProcessEnv> = {}) {
    const child = spawn(process.execPath, args, { cwd: workdir, env: { ...env, ...override }, stdio: "inherit" });
    processes.push(child);
    child.on("exit", (code) => stop(code || 1));
    child.on("error", () => stop(1));
  }

  process.once("SIGINT", () => stop(0));
  process.once("SIGTERM", () => stop(0));

  start(["--import", "tsx", "sync-server/index.ts"]);
  try {
    for (let attempt = 0; attempt < 60 && !stopping; attempt++) {
      const health = await fetch(`${syncURL}/health`, { signal: AbortSignal.timeout(1000) }).catch(() => null);
      if (health?.ok) {
        start(["node_modules/next/dist/bin/next", "dev", "--hostname", "127.0.0.1", "--port", String(webPort)], {
          NODE_OPTIONS: `--require=${JSON.stringify(resolve("tests/e2e/mock-gemini.cjs"))}`,
          NEXT_FONT_GOOGLE_MOCKED_RESPONSES: resolve("tests/e2e/mock-fonts.cjs"),
        });
        return;
      }
      await delay(250);
    }
    stop(1);
  } catch {
    stop(1);
  }
}

void run().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
