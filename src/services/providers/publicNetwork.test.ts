import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { callUrl } from "./http";
import { isPublicAddress } from "./publicNetwork";

vi.mock("server-only", () => ({}));

let server: Server;
let port: number;
let hits = 0;
beforeAll(async () => {
  server = createServer((_, response) => {
    hits += 1;
    response.end("inside");
  });
  await new Promise<void>((resolve) => server.listen(0, () => resolve()));
  port = (server.address() as AddressInfo).port;
});
afterAll(() => server.close());

it.each(["127.0.0.1", "10.1.2.3", "172.20.0.1", "192.168.0.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "255.255.255.255", "::1", "::", "fe80::1", "fd00::1", "::ffff:127.0.0.1", "2002:7f00:1::", "not an address"])(
  "%s is private",
  (address) => expect(isPublicAddress(address)).toBe(false),
);
it.each(["8.8.8.8", "172.32.0.1", "104.18.0.1", "2606:4700::1111"])("%s is public", (address) => expect(isPublicAddress(address)).toBe(true));

it.each(["localhost", "127.0.0.1", "[::1]", "2130706433", "0x7f.1", "[::ffff:127.0.0.1]"])("keeps a normal user away from http://%s", async (host) => {
  hits = 0;
  await expect(callUrl({ name: "Api", isLocalAllowed: false }, `http://${host}:${port}/`)).rejects.toThrow("private network");
  expect(hits).toBe(0);
});

it("lets the owner use a local server", async () => {
  const response = await callUrl({ name: "Api", isLocalAllowed: true }, `http://localhost:${port}/`);
  expect(await response.text()).toBe("inside");
});
