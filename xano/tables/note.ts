import { f, table } from "@xano/sdk";
import { userTable } from "@xano-sdk/auth";

// A note belongs to the user who wrote it. Every read filters on `owner`.
export const note = table({
  name: "note",
  schema: {
    title: f.text({ required: true, methods: ["trim"] }),
    body: f.text(),
    owner: f.tableRef(userTable),
  },
  index: [{ type: "btree", fields: [{ name: "owner" }] }],
});
