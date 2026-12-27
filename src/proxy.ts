import { NextResponse, type NextRequest } from "next/server";
import { NEXT_PAGE } from "@/lib/nextPage";
import { SESSION_COOKIE } from "@/lib/session";
import { findUserByToken } from "@/services/users.services";

// Only these open without a login. Invite links are open to everyone, also to signed-in users.
const SIGNED_OUT_PAGES = ["/login", "/signup"];

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === "/logout" || pathname === "/api/health" || pathname.startsWith("/invite/")) return NextResponse.next();

  const user = await findUserByToken(request.cookies.get(SESSION_COOKIE)?.value);
  if (SIGNED_OUT_PAGES.includes(pathname)) {
    return user ? NextResponse.redirect(new URL("/", request.url)) : NextResponse.next();
  }
  if (user) return NextResponse.next();
  if (pathname.startsWith("/api/")) return NextResponse.json({ message: "Sign in first" }, { status: 401 });
  // A Server Action checks the login itself, and tells the open page that it is signed out.
  if (request.headers.has("next-action")) return NextResponse.next();
  const login = new URL("/login", request.url);
  if (pathname !== "/") login.searchParams.set(NEXT_PAGE, pathname);
  return NextResponse.redirect(login);
}

export const config = {
  // The helper on a linked computer has a token of its own. Its routes check that, and Vercel's
  // cache only answers when this does not run first.
  matcher: ["/((?!api/helper/|_next/static|_next/image|favicon.ico|icon.svg|apple-icon.png).*)"],
};
