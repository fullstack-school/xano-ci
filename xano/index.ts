import { workspace } from "@xano/sdk";
import { registerAuth } from "@xano-sdk/auth";
import { createNote, getNote, listNotes, notesGroup, notesOf, onlyOwnNotes } from "./api/notes.js";
import { note } from "./tables/note.js";

// The xano-ci backend: the auth module's sign-up and log-in, and notes that only their owner can read.
const app = workspace("xano-ci");
registerAuth(app, { canonical: "authn" });

export default app
  .registerTables([note])
  .registerApiGroups([notesGroup])
  .registerFunctions([notesOf])
  .registerQueries([createNote, listNotes, getNote])
  .registerWorkflowTests([onlyOwnNotes]);
