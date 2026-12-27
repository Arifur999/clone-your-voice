// Where the app keeps what it saves. A key looks like a file path, for example
// "users/<id>/generations/<id>.json". Keys are made by userKey, never from a request.
export interface Storage {
  // Null when nothing is saved under the key.
  readJson(key: string): Promise<unknown>;
  // Only the entry with this id, from a JSON that is a long list. Null when it is not there.
  readEntry(key: string, id: string): Promise<unknown>;
  // `change` gets what is saved now and returns the new value, or null to leave it alone. When
  // two changes collide it is called again, so it must not do anything else.
  changeJson(key: string, change: (current: unknown) => unknown): Promise<void>;
  // Every JSON directly in the folder. One that cannot be read is null.
  listJson(folder: string): Promise<unknown[]>;
  saveFile(key: string, data: Buffer): Promise<void>;
  // Null when it is not there.
  readFile(key: string): Promise<Buffer | null>;
  // Answers a browser that plays the file, or saves it when there is a downloadName.
  serveFile(key: string, request: Request, downloadName: string | null): Promise<Response>;
  remove(...keys: string[]): Promise<void>;
  removeFolder(folder: string): Promise<void>;
  // Throws when something cannot be reached.
  check(): Promise<void>;
}

export const NOT_FOUND = () => Response.json({ message: "File not found" }, { status: 404 });
