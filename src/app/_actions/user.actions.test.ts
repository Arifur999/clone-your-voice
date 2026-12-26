import { expect, it, vi } from "vitest";
import { getUser } from "@/lib/auth";
import { addUser, removeUser, renewInvite } from "@/services/users.services";
import { setSignUpOpen } from "@/services/settings.services";
import { addUserAction, removeUserAction, renewInviteAction, setSignUpOpenAction } from "./user.actions";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));
vi.mock("@/lib/auth", () => ({ getUser: vi.fn() }));
vi.mock("@/services/settings.services", () => ({ setSignUpOpen: vi.fn() }));
vi.mock("@/services/users.services", () => ({ addUser: vi.fn(async () => "token"), renewInvite: vi.fn(async () => "token"), removeUser: vi.fn() }));

const id = "7b0d6f0e-6c0b-4c5e-9a43-0d2a3c1f7e11";
const doAll = async () => [await addUserAction("Karim"), await renewInviteAction(id), await removeUserAction(id), await setSignUpOpenAction(true)].map(({ status }) => status);

it("only lets the owner manage users", async () => {
  vi.mocked(getUser).mockResolvedValue({ id, name: "Rahim", isOwner: false });
  expect(await doAll()).toEqual(["error", "error", "error", "error"]);
  for (const change of [addUser, renewInvite, removeUser, setSignUpOpen]) expect(change).not.toHaveBeenCalled();

  vi.mocked(getUser).mockResolvedValue({ id: "owner", name: "admin", isOwner: true });
  expect(await doAll()).toEqual(["success", "success", "success", "success"]);
});
