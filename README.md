# xano-ci

[![ci](https://github.com/fullstack-school/xano-ci/actions/workflows/ci.yml/badge.svg)](https://github.com/fullstack-school/xano-ci/actions/workflows/ci.yml) [![Node 24](https://img.shields.io/badge/node-24-2f6f4f)](https://nodejs.org) [![Article](https://img.shields.io/badge/article-fullstack.school-2f6f4f)](https://fullstack.school/xano-github-actions/) [![Open in Codespaces](https://img.shields.io/badge/open_in-Codespaces-24292f?logo=github&logoColor=white)](https://codespaces.new/fullstack-school/xano-ci)

Runs a Xano backend inside GitHub Actions and tests it over HTTP, with no Xano account and no secrets.

<!-- run -->
```console
$ npm test
→ Deploying xano/index.ts → Xano Engine
✓ Redeployed to xanosdk-…, keeping its data (URL unchanged) (683ms)
…
  PASS  notes/of_owner returns only that owner's notes  [workflow]
✓ 1 passed, 0 failed
…
✔ a request without a token is refused
✔ another user's notes never appear in your list
✔ another user's note is a 404, the same as one that doesn't exist
✔ the owner can read their own note
✔ a note needs a title
ℹ pass 5
ℹ fail 0
```

## What it shows

These are the measurements behind [Test your Xano backend in GitHub Actions, with no account or secrets](https://fullstack.school/xano-github-actions/), run on 5 December 2026:

- The whole CI job takes 26 seconds on GitHub's `ubuntu-latest` runner: install, download the Xano Engine (33 MB), deploy, and run both test suites.
- Xano's own tests run inside the engine and can't sign in as a user, so they never see an endpoint's `auth` gate. With the owner checks taken out of the code, Xano's suite still passes 1 of 1, and the HTTP tests fail 2 of 5.
- On an Apple M5 Max, a redeploy to the running engine takes about half a second, so a coding agent can deploy and test after every change.

## Run it

Needs Node 24. No Xano account.

```bash
git clone https://github.com/fullstack-school/xano-ci.git && cd xano-ci
npm install
npm test        # deploy to the Xano Engine on this machine, then run both test suites
npm run dev     # the notes app, against the same backend
```

The first deploy downloads the engine version pinned in `package.json` and starts it. Later deploys reuse it.

## Use it in your project

In a project that `npx @xano/sdk init` created, add a `test:api` script that runs your HTTP tests, then add this job to a workflow:

<!-- include: .github/workflows/ci.yml#api -->
```yaml
# The backend runs on the Xano Engine inside the runner: no Xano account, no secrets, no network calls
# to Xano beyond downloading the engine version pinned in package.json.
api:
  runs-on: ubuntu-latest
  steps:
    - uses: actions/checkout@v4
    - uses: actions/setup-node@v4
      with:
        node-version-file: .nvmrc
        cache: npm
    - run: npm ci
    # Types, routes and the lock: the same gate Xano's templates run.
    - run: npm run xano:check
    # Start the engine and deploy the backend to it.
    - run: npm run xano:deploy
    # Xano's own unit and workflow tests, run inside the engine.
    - run: npm run xano:test
    # The HTTP tests: sign-in, permissions, validation, as a client sees them.
    - run: npm run test:api
```

Write an HTTP test for every rule a request has to pass: who may read a row, who may change it, what a bad input gets back. These two are the ones that fail when the owner checks go missing:

<!-- include: test/api.test.ts#isolation -->
```ts
test("another user's notes never appear in your list", async () => {
  const res = await call("GET notes", { token: bob });
  assert.equal(res.status, 200);
  assert.deepEqual(res.json.filter((n: { id: number }) => n.id === aliceNote), []);
});

test("another user's note is a 404, the same as one that doesn't exist", async () => {
  assert.equal((await call("GET notes/{id}", { token: bob, id: aliceNote })).status, 404);
  assert.equal((await call("GET notes/{id}", { token: bob, id: 999_999_999 })).status, 404);
});
```

## How it works

| File | What it does |
|---|---|
| [`xano/index.ts`](xano/index.ts) | The backend: the `@xano-sdk/auth` module's sign-up and log-in, plus notes |
| [`xano/tables/note.ts`](xano/tables/note.ts) | The `note` table, with an `owner` column pointing at the user |
| [`xano/api/notes.ts`](xano/api/notes.ts) | Create, list and read notes, the `notes/of_owner` function, and a Xano workflow test |
| [`test/api.test.ts`](test/api.test.ts) | The HTTP tests, using the paths and input types from `xano/routes.gen.ts` |
| [`.github/workflows/ci.yml`](.github/workflows/ci.yml) | The `api` job above, and the fullstack.school README checks |
| [`frontend/`](frontend/) | The React app `npx @xano/sdk init` generated, turned into a small notes app |

Reading one note checks the owner on the server, and answers 404 for a note that belongs to someone else:

<!-- include: xano/api/notes.ts#getNote -->
```ts
export const getNote = query({
  name: "notes/{id}",
  verb: "GET",
  apiGroup: notesGroup,
  auth: userTable,
  input: { id: input.int({ required: true }) },
  stack: [
    s.db.get({ table: note, fieldValue: inp("id"), as: "note" }),
    // 404 for a missing note and for someone else's alike, so an id never tells a stranger it exists.
    ...guard.owner("note", "owner"),
  ],
  response: ref("note"),
});
```

## What the tests prove

- Inside Xano: `notes/of_owner` returns one owner's notes and leaves out another owner's.
- Over HTTP, against the deployed backend:
  - a request without a token gets 401;
  - another user's notes never appear in your list;
  - another user's note is a 404, the same answer as a note that doesn't exist;
  - the owner can read their own note;
  - a note without a title gets 400.
- The HTTP tests are the only ones that see the `auth` gate. [Xano's test docs](https://github.com/xano-sdk/sdk/blob/main/llms/tests.md) say a workflow test runs an endpoint without it, so a sign-in check can only be proved from outside.

## Limits

- Each CI run starts an empty engine. The tests sign up their own users, so they never depend on earlier data.
- Xano AI is off on an engine nobody signed in to. To test an endpoint that calls a model, deploy to a cloud ephemeral (`npm run xano:deploy:ephemeral`) with a Xano sign-in stored as a CI secret.
- One engine on one runner: this proves behaviour, not load.

MIT licence. Questions and corrections: [open an issue](https://github.com/fullstack-school/xano-ci/issues).
