import { getUser } from "@/lib/auth";
import { readComputerView } from "@/services/computerStudio.services";
import { wakeComputer } from "@/services/linkedComputer.services";

// Asked every few seconds by a page that needs the linked computer, which keeps it awake. A
// Server Action would have to wait for the ones before it.
export async function POST() {
  const user = await getUser();
  if (!user) return Response.json({ message: "Sign in first" }, { status: 401 });
  await wakeComputer(user);
  return Response.json(await readComputerView(user));
}
