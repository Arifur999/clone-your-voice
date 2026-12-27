import type { ComputerView } from "@/types/computer.types";
import { useDesktop } from "./useDesktop";

// The folders that a linked computer shows. The app on that computer itself knows first when one
// is added or taken away. The website hears it some seconds later.
export function useFolders({ id, folders }: ComputerView) {
  const desktop = useDesktop();
  const isHere = desktop?.computerId === id;
  return { isHere, folders: isHere ? desktop.folders : folders };
}
