import type { Computer } from "./computer";
import { LISTENING_MODELS, LOCAL_MODELS, type ListeningModel, type LocalModel } from "./models";

export type Fit = "good" | "slow" | "no";

// A computer sold with 16 GB reports a little less.
const ROUNDING_GB = 0.5;
const hasAtLeast = (have: number | null, need: number) => have !== null && have + ROUNDING_GB >= need;

const fitOnGpu = ({ gpu: need }: LocalModel, { gpu, memoryGb }: Computer): Fit => {
  if (!need || !gpu) return "no";
  if (need.onlyNvidia && gpu.maker !== "nvidia") return "no";
  // A Mac's graphics chip uses the computer's own memory, and the system needs some of it.
  const have = gpu.maker === "apple" ? (memoryGb ?? 0) * 0.6 : gpu.memoryGb;
  if (hasAtLeast(have, need.enough)) return "good";
  return hasAtLeast(have, need.least) ? "slow" : "no";
};

const fitOnProcessor = ({ onProcessor, memoryGb: need }: LocalModel, { memoryGb }: Computer): Fit => {
  // Some browsers do not tell the memory. Then it is taken to be enough.
  if (onProcessor === "no" || (memoryGb !== null && !hasAtLeast(memoryGb, need))) return "no";
  return onProcessor === "fast" ? "good" : "slow";
};

// True for a model that nothing on this kind of computer makes run, however strong it is.
const isElsewhere = ({ notOn }: LocalModel, { system }: Computer) => system === "phone" || (system !== null && notOn?.includes(system) === true);

export const rateModel = (model: LocalModel, computer: Computer): Fit => {
  if (isElsewhere(model, computer)) return "no";
  const fits = [fitOnGpu(model, computer), fitOnProcessor(model, computer)];
  return fits.includes("good") ? "good" : fits.includes("slow") ? "slow" : "no";
};

export interface RatedModel {
  model: LocalModel;
  fit: Fit;
  isElsewhere: boolean;
}

const ORDER: Record<Fit, number> = { good: 0, slow: 1, no: 2 };
export const rateModels = (computer: Computer): RatedModel[] =>
  LOCAL_MODELS.map((model) => ({ model, fit: rateModel(model, computer), isElsewhere: isElsewhere(model, computer) })).sort((a, b) => ORDER[a.fit] - ORDER[b.fit]);

// Bangla and cloning are what this app is for, so a slow model that has both beats a quick one
// that does not. Without one, the first that runs well.
export const recommendModel = (rated: RatedModel[]): RatedModel | null => {
  const usable = rated.filter(({ fit }) => fit !== "no");
  return usable.find(({ model }) => model.clones && model.speaks.includes("bn")) ?? usable[0] ?? null;
};

export const recommendListeningModel = ({ gpu, memoryGb }: Computer): ListeningModel =>
  (gpu?.maker === "nvidia" && hasAtLeast(gpu.memoryGb, 4)) || hasAtLeast(memoryGb, 16) ? LISTENING_MODELS.turbo : LISTENING_MODELS.small;
