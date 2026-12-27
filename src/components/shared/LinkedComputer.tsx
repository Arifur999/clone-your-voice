"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { ComputerView } from "@/types/computer.types";

const LinkedComputerContext = createContext<ComputerView | null>(null);

// Tells every field below it that files can also come from this computer.
export function LinkedComputerProvider({ computer, children }: { computer: ComputerView | null; children: ReactNode }) {
  return <LinkedComputerContext value={computer}>{children}</LinkedComputerContext>;
}

export const useLinkedComputer = () => useContext(LinkedComputerContext);
