import { after } from "next/server";
import { getUser } from "@/lib/auth";
import { readComputerView } from "@/services/computerStudio.services";
import { saveAgain } from "@/services/computerWork.services";
import { wakeComputer } from "@/services/linkedComputer.services";

// Only looks, and lets the computer sleep. For a page that does not need it now, but shows what it
// made before.
export async function GET() {
  const user = await getUser();
  if (!user) return Response.json({ message: "Sign in first" }, { status: 401 });
  return Response.json(await readComputerView(user));
}

// Asked every few seconds by a page that needs the linked computer, which keeps it awake. A
// Server Action would have to wait for the ones before it.
export async function POST() {
  const user = await getUser();
  if (!user) return Response.json({ message: "Sign in first" }, { status: 401 });
  await wakeComputer(user);
  const computer = await readComputerView(user);
  // Takes much longer than the page may wait.
  if (computer) after(async () => saveAgain(user, computer.jobs));
  return Response.json(computer);
}
