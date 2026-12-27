import { localModel } from "@/lib/local/models";
import { canDo, PROVIDERS } from "@/lib/providers/catalog";
import type { Workspace } from "@/types/tts.types";

// What can copy a voice, with only the models that do. One that may refuse to comes last, so a
// form does not open with it while there is another.
export const listCloning = (workspaces: Workspace[]): Workspace[] => {
  const cloning = workspaces
    .filter(({ connection }) => canDo(connection, "clone"))
    .map((workspace) => ({ ...workspace, models: workspace.models.filter(({ id }) => localModel(id)?.clones !== false) }));
  const mayRefuse = ({ connection: { provider } }: Workspace) => !PROVIDERS[provider].isOnThisComputer && Boolean(PROVIDERS[provider].cloneNote);
  return [...cloning.filter((workspace) => !mayRefuse(workspace)), ...cloning.filter(mayRefuse)];
};
