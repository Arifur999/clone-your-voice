import "server-only";
import { lookup } from "node:dns";
import { BlockList, isIP, type LookupFunction } from "node:net";
import { Agent, buildConnector } from "undici";

// A user types the base URL of an API, and this computer opens it. Without a check, that would
// let any user reach the router, other computers at home, or programs that only listen on
// localhost. The check runs on the address that is really connected to, for every connection,
// so a redirect or a domain name that points inside does not get around it.

export const PRIVATE_ADDRESS = "PRIVATE_ADDRESS";

const privateIpv4 = new BlockList();
for (const [network, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 3],
] as const) {
  privateIpv4.addSubnet(network, prefix, "ipv4");
}

// All public IPv6 addresses start with 2 or 3. These ranges inside that carry an IPv4 address.
const publicIpv6 = new BlockList();
publicIpv6.addSubnet("2000::", 3, "ipv6");
const tunnelIpv6 = new BlockList();
tunnelIpv6.addSubnet("2001::", 32, "ipv6");
tunnelIpv6.addSubnet("2002::", 16, "ipv6");

export const isPublicAddress = (address: string) => {
  const version = isIP(address);
  if (version === 4) return !privateIpv4.check(address, "ipv4");
  return version === 6 && publicIpv6.check(address, "ipv6") && !tunnelIpv6.check(address, "ipv6");
};

const refusal = () => Object.assign(new Error("Private address"), { code: PRIVATE_ADDRESS });

const publicLookup: LookupFunction = (hostname, options, callback) => {
  lookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) return callback(error, "");
    const [first, ...others] = addresses.filter(({ address }) => isPublicAddress(address));
    if (!first) return callback(refusal(), "");
    if (options.all) callback(null, [first, ...others]);
    else callback(null, first.address, first.family);
  });
};

const connect = buildConnector({ lookup: publicLookup });

// Without these, undici gives up on an answer after 5 minutes by itself. `callUrl` has its own limit.
const NO_LIMIT = { headersTimeout: 0, bodyTimeout: 0 };

// Anywhere, for the owner's own APIs. A model on this computer may need many minutes.
export const anyNetwork = new Agent(NO_LIMIT);

export const publicNetwork = new Agent({
  ...NO_LIMIT,
  connect: (options, callback) => {
    // An address written as numbers is never looked up, so it is checked here.
    const host = options.hostname.replace(/^\[|\]$/g, "");
    if (isIP(host) && !isPublicAddress(host)) callback(refusal(), null);
    else connect(options, callback);
  },
});
