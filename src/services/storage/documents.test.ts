import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { createDocuments, type RunQuery } from "./documents";

vi.mock("server-only", () => ({}));

// A real Postgres that runs inside the test.
const database = new PGlite();
const query: RunQuery = async (text, values) => (await database.query<Record<string, unknown>>(text, values)).rows;
const documents = createDocuments(query);

beforeAll(async () => {
  const sql = await readFile("scripts/documents.sql", "utf8");
  await database.exec(sql);
  // Every deploy runs it again.
  await database.exec(sql);
}, 30_000);
beforeEach(async () => {
  await database.exec("delete from documents");
});
afterAll(async () => database.close());

it("saves, replaces and removes a document", async () => {
  expect(await documents.readJson("a.json")).toBeNull();
  await documents.changeJson("a.json", () => ({ text: "বাংলা \u0000 'quote' $1" }));
  expect(await documents.readJson("a.json")).toEqual({ text: "বাংলা \u0000 'quote' $1" });
  await documents.changeJson("a.json", (saved) => [saved, 2]);
  expect(await documents.readJson("a.json")).toEqual([{ text: "বাংলা \u0000 'quote' $1" }, 2]);
  await documents.changeJson("a.json", () => null);
  expect(await documents.readJson("a.json")).toHaveLength(2);
  await documents.remove("a.json", "b.json");
  expect(await documents.readJson("a.json")).toBeNull();
});

it("finds one entry of a long list, whatever is in the others", async () => {
  expect(await documents.readEntry("users.json", "a")).toBeNull();
  await documents.changeJson("users.json", () => [{ id: "a", name: "রহিম \u0000" }, { id: "b", name: "Karim" }, { id: "b", name: "Second" }]);
  expect(await documents.readEntry("users.json", "a")).toEqual({ id: "a", name: "রহিম \u0000" });
  expect(await documents.readEntry("users.json", "b")).toEqual({ id: "b", name: "Karim" });
  expect(await documents.readEntry("users.json", "' or 1=1 --")).toBeNull();
});

it("loses nothing when many change one document at once", async () => {
  await Promise.all([1, 2, 3, 4, 5].map(async (n) => documents.changeJson("list.json", (saved) => [...((saved as number[]) ?? []), n])));
  expect(((await documents.readJson("list.json")) as number[]).sort()).toEqual([1, 2, 3, 4, 5]);
});

it("keeps folders apart, also when their names start the same", async () => {
  for (const key of ["generations/1.json", "users/a/generations/2.json", "users/a/connections.json", "users/ab/generations/3.json"]) {
    await documents.changeJson(key, () => key);
  }
  expect(await documents.listJson("generations")).toEqual(["generations/1.json"]);
  expect(await documents.listJson("users/a/generations")).toEqual(["users/a/generations/2.json"]);
  await documents.removeFolder("users/a");
  expect(await documents.listJson("users")).toEqual(["users/ab/generations/3.json"]);
  expect(await documents.listJson("generations")).toHaveLength(1);
});
