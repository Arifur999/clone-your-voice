import "server-only";
import { io } from "next/cache";
import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { createSession, findUserByToken } from "@/services/users.services";
import type { User } from "@/types/user.types";
import { SESSION_COOKIE, SESSION_MAX_AGE_SECONDS } from "./session";

// proxy.ts already redirects signed-out visitors. Pages, actions and route handlers call this
// too, because a Server Action can be posted to any path, including one the proxy lets through.
export const getUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  // The check reads the current time, which Next must not do ahead of the request.
  await io();
  return findUserByToken(token);
});

export const requireUser = async (): Promise<User> => (await getUser()) ?? redirect("/login");

export const requireOwner = async (): Promise<User> => {
  const user = await requireUser();
  return user.isOwner ? user : notFound();
};

export const startSession = async (user: User) => {
  const isHttps = (await headers()).get("x-forwarded-proto") === "https";
  (await cookies()).set(SESSION_COOKIE, await createSession(user), {
    httpOnly: true,
    sameSite: "lax",
    // Plain http is allowed so the app also works from a phone on the home network.
    secure: isHttps,
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
};

export const endSession = async () => (await cookies()).delete(SESSION_COOKIE);
