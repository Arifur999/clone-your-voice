"use client";

import { Download } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { ComputerFiles } from "@/components/shared/ComputerFiles";
import { FolderButtons } from "@/components/shared/FolderButtons";
import { FilePlayer } from "@/components/shared/FilePlayer";
import { useT } from "@/components/shared/Language";
import { Button } from "@/components/ui/button";
import { useFolders } from "@/hooks/useFolders";
import type { ComputerView } from "@/types/computer.types";

const saveFile = (file: File) => {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  link.click();
  URL.revokeObjectURL(url);
};

// The computer's own files, to look around in, play and save.
export function FilesStep({ computer }: { computer: ComputerView }) {
  const t = useT();
  const [file, setFile] = useState<File | null>(null);
  const { folders, isHere } = useFolders(computer);

  return (
    <div className="space-y-6">
      <section aria-label={t("Files on your computer")} className="rounded-lg border p-4">
        <ComputerFiles computer={computer} onSelect={setFile} />
      </section>
      {file && (
        <section aria-label={file.name} className="space-y-3 rounded-lg border p-4">
          <p className="font-medium break-words">{file.name}</p>
          <FilePlayer file={file} label={file.name} />
          <Button type="button" variant="outline" onClick={() => saveFile(file)}>
            <Download aria-hidden="true" />
            {t("Save it on this device")}
          </Button>
        </section>
      )}
      {isHere && folders && folders.length > 0 && (
        <section aria-labelledby="folders-title" className="space-y-2 rounded-lg border p-4">
          <h2 id="folders-title" className="font-semibold">
            {t("Folders that this website may look into")}
          </h2>
          <FolderButtons folders={folders} />
        </section>
      )}
      <div className="space-y-2 text-sm text-muted-foreground">
        <p>
          {t("To use a file, press “From my computer” where you give a sample or a recording, for example on the page")}{" "}
          <Link href="/voices" className="text-primary underline underline-offset-4">
            {t("Clone voice")}
          </Link>
        </p>
        <p>{t("Only sound and video in the folders you chose can be seen, and only by you. From here nothing on the computer can be changed or deleted.")}</p>
      </div>
    </div>
  );
}
