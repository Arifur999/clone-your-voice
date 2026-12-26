import { endSession } from "@/lib/auth";

// A route and not a Server Action, because a plain form post loads a whole new page. Next keeps
// visited pages hidden in the tab, and the next person to sign in there must not get them.
export async function POST() {
  await endSession();
  // 303 makes the browser open the login page with a GET.
  return new Response(null, { status: 303, headers: { Location: "/login" } });
}
