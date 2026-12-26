import "server-only";
import { logger } from "@/lib/logger";
import type { Storage } from "./storage.types";

// JSON in one Postgres table, which scripts/prepare-cloud.mjs creates. Every step is a single
// statement, because the database is reached over HTTP and keeps no connection open.

export type RunQuery = (text: string, values: unknown[]) => Promise<Record<string, unknown>[]>;

const MAX_TRIES = 10;
const MAX_PAUSE_MS = 60;

const parse = (row: Record<string, unknown>): unknown => {
  try {
    return JSON.parse(String(row.value));
  } catch {
    logger.warn("Skipped an unreadable document");
    return null;
  }
};

export const createDocuments = (query: RunQuery): Pick<Storage, "readJson" | "changeJson" | "listJson" | "remove" | "removeFolder"> => ({
  async readJson(key) {
    const [row] = await query("select value from documents where key = $1", [key]);
    return row ? JSON.parse(String(row.value)) : null;
  },

  // The version makes sure that nobody saved in between. If somebody did, start again.
  async changeJson(key, change) {
    for (let tries = 1; tries <= MAX_TRIES; tries += 1) {
      const [row] = await query("select value, version from documents where key = $1", [key]);
      const next = change(row ? JSON.parse(String(row.value)) : null);
      if (next === null) return;

      const value = JSON.stringify(next);
      const saved = row
        ? await query("update documents set value = $2, version = version + 1 where key = $1 and version = $3 returning key", [key, value, row.version])
        : await query("insert into documents (key, value) values ($1, $2) on conflict do nothing returning key", [key, value]);
      if (saved.length > 0) return;
      await new Promise((resolve) => setTimeout(resolve, Math.random() * MAX_PAUSE_MS * tries));
    }
    throw new Error("Too many changes to one document at once");
  },

  async listJson(folder) {
    return (await query("select value from documents where starts_with(key, $1)", [`${folder}/`])).map(parse);
  },

  async remove(...keys) {
    await query("delete from documents where key = any($1::text[])", [keys]);
  },

  async removeFolder(folder) {
    await query("delete from documents where starts_with(key, $1)", [`${folder}/`]);
  },
});
