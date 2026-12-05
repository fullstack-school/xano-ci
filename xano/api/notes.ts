import { apiGroup, auth, c, col, defineFunction, expr, fl, guard, inp, input, query, ref, s, withFilters, workflowTest } from "@xano/sdk";
import { userTable } from "@xano-sdk/auth";
import { note } from "../tables/note.js";

export const notesGroup = apiGroup({ name: "notes", canonical: "notes" });

// #region notesOf
// One user's notes, newest first. The list endpoint passes the
// caller's id; a test can pass any id, since Xano's own tests
// can't sign in as a user (README, "What the tests prove").
export const notesOf = defineFunction({
  name: "notes/of_owner",
  input: { owner: input.int({ required: true }) },
  stack: [
    s.db.query({
      table: note,
      where: expr(col("owner"), "=", inp("owner")),
      sort: [{ sortBy: "created_at", dir: "desc" }],
      as: "rows",
    }),
  ],
  response: ref("rows"),
});
// #endregion

export const createNote = query({
  name: "notes",
  verb: "POST",
  apiGroup: notesGroup,
  auth: userTable,
  input: { title: input.text({ required: true }), body: input.text() },
  stack: [s.db.add({ table: note, row: { title: inp("title"), body: inp("body"), owner: auth("id") }, as: "row" })],
  response: ref("row"),
});

export const listNotes = query({
  name: "notes",
  verb: "GET",
  apiGroup: notesGroup,
  auth: userTable,
  stack: [
    s.function.call({
      fn: notesOf,
      input: { owner: auth("id") },
      as: "rows",
    }),
  ],
  response: ref("rows"),
});

// #region getNote
export const getNote = query({
  name: "notes/{id}",
  verb: "GET",
  apiGroup: notesGroup,
  auth: userTable,
  input: { id: input.int({ required: true }) },
  stack: [
    s.db.get({ table: note, fieldValue: inp("id"), as: "note" }),
    // 404 for a missing note and for someone else's alike,
    // so an id never tells a stranger that it exists.
    ...guard.owner("note", "owner"),
  ],
  response: ref("note"),
});
// #endregion

// #region workflowTest
// Runs inside Xano with `npm run xano:test`: two owners' notes,
// and the function returns one owner's.
export const onlyOwnNotes = workflowTest({
  name: "notes/of_owner returns only that owner's notes",
  stack: [
    s.db.add({
      table: note,
      row: { title: c.text("mine"), owner: c.int(1) },
      as: "a",
    }),
    s.db.add({
      table: note,
      row: { title: c.text("theirs"), owner: c.int(2) },
      as: "b",
    }),
    s.function.call({
      fn: notesOf,
      input: { owner: c.int(1) },
      as: "mine",
    }),
    s.expect.to_equal({
      expr: withFilters(ref("mine"), fl.count()),
      value: c.int(1),
    }),
    s.expect.to_equal({
      expr: ref("mine.0.title"),
      value: c.text("mine"),
    }),
  ],
});
// #endregion
