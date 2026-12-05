// The API over real HTTP, against the backend `npm run xano:deploy` started (its URL is in .env.local).
// These are the checks Xano's in-engine tests can't make: its workflow tests don't enforce an endpoint's
// `auth` gate, so whether one user can read another's notes is only provable from outside.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { before, test } from "node:test";
import { ROUTES, routePath, routeUrl, type RouteInputs } from "../xano/routes.gen.ts";

const base = process.env.XANO_URL ?? /^VITE_XANO_HOST=(.+)$/m.exec(readFileSync(".env.local", "utf8"))?.[1];
if (!base) throw new Error("No backend URL: run `npm run xano:deploy` first, or set XANO_URL.");

type Route = keyof typeof ROUTES;

async function call(route: Route, opts: { token?: string; body?: unknown; id?: number } = {}) {
  const path = opts.id === undefined ? routePath(route as never) : routePath(route as never, { id: opts.id } as never);
  const res = await fetch(routeUrl(path, base), {
    method: ROUTES[route].verb,
    headers: {
      ...(opts.body === undefined ? {} : { "content-type": "application/json" }),
      ...(opts.token ? { authorization: `Bearer ${opts.token}` } : {}),
    },
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  });
  return { status: res.status, json: await res.json().catch(() => null) };
}

// A new account per run, so the tests never depend on what an earlier run left behind.
async function signUp(name: string): Promise<string> {
  const body: RouteInputs["POST auth/signup"] = { name, email: `${name}-${crypto.randomUUID()}@example.test`, password: "test-pass-1" };
  const res = await call("POST auth/signup", { body });
  assert.equal(res.status, 200, `sign-up failed: ${JSON.stringify(res.json)}`);
  return res.json.authToken;
}

let alice: string;
let bob: string;
let aliceNote: number;
before(async () => {
  [alice, bob] = await Promise.all([signUp("alice"), signUp("bob")]);
  const res = await call("POST notes", { token: alice, body: { title: "Alice's plan", body: "private" } });
  assert.equal(res.status, 200);
  aliceNote = res.json.id;
});

test("a request without a token is refused", async () => {
  assert.equal((await call("GET notes")).status, 401);
});

// #region isolation
test("another user's notes never appear in your list", async () => {
  const res = await call("GET notes", { token: bob });
  assert.equal(res.status, 200);
  const ids = res.json.map((n: { id: number }) => n.id);
  assert.ok(!ids.includes(aliceNote));
});

test("someone else's note is a 404, like a missing one", async () => {
  const get = (id: number) => call("GET notes/{id}", { token: bob, id });
  const theirs = await get(aliceNote);
  const missing = await get(999_999);
  assert.equal(theirs.status, 404);
  assert.equal(missing.status, 404);
});
// #endregion

test("the owner can read their own note", async () => {
  const res = await call("GET notes/{id}", { token: alice, id: aliceNote });
  assert.equal(res.status, 200);
  assert.equal(res.json.title, "Alice's plan");
});

test("a note needs a title", async () => {
  const res = await call("POST notes", { token: alice, body: { body: "no title" } });
  assert.equal(res.status, 400);
});
