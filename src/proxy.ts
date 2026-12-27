import { NextResponse, type NextRequest } from "next/server";
import { NEXT_PAGE } from "@/lib/nextPage";
import { SESSION_COOKIE } from "@/lib/session";
import { AGREE_PAGE, TERMS_PAGE } from "@/lib/terms";
import { WELCOME_PAGE } from "@/lib/welcome";
import { findUserByToken } from "@/services/users.services";

// Open to everyone, signed in or not. So are invite links.
const OPEN_PAGES = [WELCOME_PAGE, TERMS_PAGE, "/logout", "/api/health"];
const SIGNED_OUT_PAGES = ["/login", "/signup"];

// The way back is in the address, for after the login.
const sendTo = (page: string, request: NextRequest) => {
  const url = new URL(page, request.url);
  if (request.nextUrl.pathname !== "/") url.searchParams.set(NEXT_PAGE, request.nextUrl.pathname);
  return NextResponse.redirect(url);
};

// Somebody who opens the front page and is not signed in may not know the app yet. In the window
// of the Windows app they do.
const isInWindowsApp = (request: NextRequest) => request.headers.get("sec-ch-ua")?.includes("WebView2") ?? false;

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (OPEN_PAGES.includes(pathname) || pathname.startsWith("/invite/")) return NextResponse.next();

  const user = await findUserByToken(request.cookies.get(SESSION_COOKIE)?.value);
  if (SIGNED_OUT_PAGES.includes(pathname)) {
    return user ? NextResponse.redirect(new URL("/", request.url)) : NextResponse.next();
  }
  if (pathname.startsWith("/api/")) {
    if (!user) return NextResponse.json({ message: "Sign in first" }, { status: 401 });
    return user.mustAgree ? NextResponse.json({ message: "Agree to the terms first" }, { status: 403 }) : NextResponse.next();
  }
  // A Server Action checks the login and the terms itself, and tells the open page what is wrong.
  if (request.method === "POST" && request.headers.has("next-action")) return NextResponse.next();
  if (!user) return sendTo(pathname === "/" && !isInWindowsApp(request) ? WELCOME_PAGE : "/login", request);
  return user.mustAgree && pathname !== AGREE_PAGE ? sendTo(AGREE_PAGE, request) : NextResponse.next();
}

export const config = {
  // The helper on a linked computer has a token of its own. Its routes check that, and Vercel's
  // cache only answers when this does not run first.
  // The app and the recordings of the welcome page are for everyone.
  matcher: ["/((?!api/helper/|_next/static|_next/image|favicon.ico|icon.svg|apple-icon.png|learn/|Voice-TTS.exe).*)"],
};
