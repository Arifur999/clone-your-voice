"use client";

import { useState, useSyncExternalStore } from "react";
import { useT } from "@/components/shared/Language";
import { Message } from "@/components/shared/Message";
import { OptionSelect } from "@/components/shared/OptionSelect";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import type { AppText } from "@/lib/i18n/text";
import { readBrowserComputer } from "@/lib/local/browserComputer";
import type { Computer } from "@/lib/local/computer";
import { rateModels, recommendModel } from "@/lib/local/fit";
import { ComputerFacts } from "./ComputerFacts";
import { LinkComputer } from "./LinkComputer";
import { ModelLists } from "./ModelLists";
import { Recommendation } from "./Recommendation";
import { StepsElsewhere } from "./StepsElsewhere";

const MEMORY_SIZES = [4, 8, 12, 16, 24, 32, 64];
const GRAPHICS_SIZES = [0, 2, 4, 6, 8, 10, 12, 16, 24, 32];
const UNKNOWN = "unknown";

interface GigabyteSelectProps {
  id: string;
  label: string;
  value: number | null;
  sizes: number[];
  onChange: (value: number) => void;
}

function GigabyteSelect({ id, label, value, sizes, onChange }: GigabyteSelectProps) {
  const t = useT();
  const known = value === null || sizes.includes(value) ? sizes : [...sizes, value].sort((a, b) => a - b);
  const options = known.map((size) => ({ value: String(size), label: size === 0 ? t("None") : `${size} GB` }));

  return (
    <OptionSelect
      id={id}
      label={label}
      value={value === null ? UNKNOWN : String(value)}
      options={value === null ? [{ value: UNKNOWN, label: t("Not known") }, ...options] : options}
      onChange={(size) => size !== UNKNOWN && onChange(Number(size))}
    />
  );
}

const never = () => () => {};

// Where the app does not run on the user's own computer. The browser tells what it knows of it,
// and the user corrects the rest.
export function OtherComputer({ reason }: { reason: AppText }) {
  const t = useT();
  const found = useSyncExternalStore(never, readBrowserComputer, () => null);
  const [memoryGb, setMemoryGb] = useState<number | null>(null);
  const [graphicsGb, setGraphicsGb] = useState<number | null>(null);
  if (!found) return <PageSkeleton />;

  const computer: Computer = {
    ...found,
    memoryGb: memoryGb ?? found.memoryGb,
    gpu: graphicsGb === null ? found.gpu : { name: found.gpu?.name ?? "", maker: found.gpu?.maker ?? "other", memoryGb: graphicsGb },
  };
  const rated = rateModels(computer);
  const recommended = recommendModel(rated);
  // It only exists for Windows. Somebody on a phone may have one at home.
  const hasHelper = found.system !== "mac" && found.system !== "linux";

  return (
    <div className="space-y-8">
      {hasHelper && <LinkComputer />}
      <section aria-labelledby="computer-title" className="space-y-5 rounded-lg border p-5">
        <h2 id="computer-title" className="text-lg font-semibold">
          {t("Your computer")}
        </h2>
        <ComputerFacts computer={found} hasMemory={false} />
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">{t("A browser cannot see everything. Correct these if they are wrong.")}</p>
          <div className="grid gap-5 sm:grid-cols-2">
            <GigabyteSelect id="memory" label={t("Memory (RAM)")} value={computer.memoryGb} sizes={MEMORY_SIZES} onChange={setMemoryGb} />
            {found.gpu?.maker !== "apple" && (
              <GigabyteSelect id="graphics" label={t("Graphics memory")} value={computer.gpu?.memoryGb ?? null} sizes={GRAPHICS_SIZES} onChange={setGraphicsGb} />
            )}
          </div>
        </div>
      </section>
      <Recommendation recommended={recommended}>
        {hasHelper ? (
          <p className="text-sm text-muted-foreground">{t("Link the computer first. Then you can download this model right here.")}</p>
        ) : (
          <>
            <Message>{t(reason)}</Message>
            <StepsElsewhere computer={computer} />
          </>
        )}
      </Recommendation>
      <ModelLists rated={rated} />
    </div>
  );
}
