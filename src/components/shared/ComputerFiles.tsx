"use client";

import { ArrowLeft, FileAudio, FileVideo, Folder, LoaderCircle, RefreshCw, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { listSharedAction } from "@/app/_actions/computer.actions";
import { useT } from "@/components/shared/Language";
import { FolderButtons } from "@/components/shared/FolderButtons";
import { Message } from "@/components/shared/Message";
import { ProgressBar } from "@/components/shared/ProgressBar";
import { Button } from "@/components/ui/button";
import { useComputer } from "@/hooks/useComputer";
import { useFolders } from "@/hooks/useFolders";
import { describeComputer } from "@/lib/computer/describeComputer";
import { fetchShared, isVideo } from "@/lib/computer/fetchShared";
import type { AppText } from "@/lib/i18n/text";
import { MAX_VIDEO_BYTES } from "@/lib/limits";
import { SETUP_STEPS } from "@/lib/local/setup";
import type { ComputerView, SharedEntry, SharedFolder } from "@/types/computer.types";

const toMegabytes = (bytes: number) => (bytes / 1024 / 1024).toFixed(1);

interface Place {
  folder: SharedFolder;
  // The folders inside it that were opened, one after the other.
  path: string[];
}

interface Listing {
  entries: SharedEntry[];
  isCut: boolean;
}

function EntryButton({ entry, isDisabled, onOpen }: { entry: Pick<SharedEntry, "name" | "isFolder" | "bytes">; isDisabled: boolean; onOpen: () => void }) {
  const Icon = entry.isFolder ? Folder : isVideo(entry.name) ? FileVideo : FileAudio;
  return (
    <button
      type="button"
      disabled={isDisabled}
      onClick={onOpen}
      className="flex min-h-11 w-full items-center gap-3 rounded-lg px-2 py-2 text-left text-sm outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
    >
      <Icon className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
      <span className="min-w-0 flex-1 break-words">{entry.name}</span>
      {!entry.isFolder && <span className="shrink-0 text-muted-foreground tabular-nums">{toMegabytes(entry.bytes)} MB</span>}
    </button>
  );
}

function FolderView({ place, onPlace, onSelect }: { place: Place; onPlace: (place: Place | null) => void; onSelect: (file: File) => void }) {
  const t = useT();
  const { folder, path } = place;
  const [listing, setListing] = useState<Listing | null>(null);
  const [problem, setProblem] = useState<AppText | null>(null);
  const [tries, setTries] = useState(0);
  const [fetching, setFetching] = useState<{ name: string; percent: number } | null>(null);
  const stopping = useRef<AbortController>(null);

  useEffect(() => {
    let isOver = false;
    void listSharedAction({ folder: folder.id, path: path.join("/") })
      .catch(() => null)
      .then((result) => {
        if (isOver) return;
        if (result?.data) setListing(result.data);
        else setProblem(result?.message ?? "Could not reach the app. Check that it is still running.");
      });
    return () => {
      isOver = true;
    };
  }, [folder.id, path, tries]);

  // Leaving the folder stops what is on its way.
  useEffect(() => () => stopping.current?.abort(), []);

  const tryAgain = () => {
    setProblem(null);
    setListing(null);
    setTries(tries + 1);
  };

  const open = async ({ name, isFolder, bytes }: SharedEntry) => {
    if (isFolder) return onPlace({ folder, path: [...path, name] });
    setProblem(null);
    if (bytes > MAX_VIDEO_BYTES) {
      return setProblem({ key: "This file is over {megabytes} MB. Cut it into shorter parts or save it smaller.", values: { megabytes: MAX_VIDEO_BYTES / 1024 / 1024 } });
    }
    const stop = new AbortController();
    stopping.current = stop;
    setFetching({ name, percent: 0 });
    const result = await fetchShared({ folder: folder.id, path: [...path, name].join("/"), name, bytes }, (percent) => setFetching({ name, percent }), stop.signal);
    if (stop.signal.aborted) return;
    setFetching(null);
    if ("file" in result) onSelect(result.file);
    else setProblem(result.problem);
  };

  const cancel = () => {
    stopping.current?.abort();
    setFetching(null);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Button type="button" variant="outline" size="icon-sm" aria-label={t("Back")} title={t("Back")} onClick={() => onPlace(path.length > 0 ? { folder, path: path.slice(0, -1) } : null)}>
          <ArrowLeft aria-hidden="true" />
        </Button>
        <p className="min-w-0 truncate text-sm font-medium">{path.at(-1) ?? folder.name}</p>
      </div>
      {problem && (
        <div className="space-y-2">
          <Message isError>{t(problem)}</Message>
          {!listing && (
            <Button type="button" variant="outline" onClick={tryAgain}>
              <RefreshCw aria-hidden="true" />
              {t("Try again")}
            </Button>
          )}
        </div>
      )}
      {fetching && (
        <div className="flex items-end gap-3" role="status">
          <div className="min-w-0 flex-1 space-y-1">
            <p className="truncate text-sm">{fetching.name}</p>
            <ProgressBar label={fetching.name} percent={fetching.percent} />
          </div>
          <Button type="button" variant="outline" size="sm" onClick={cancel}>
            <X aria-hidden="true" />
            {t("Cancel")}
          </Button>
        </div>
      )}
      {!listing && !problem && <Waiting text={t("Opening the folder...")} />}
      {listing?.entries.length === 0 && <p className="text-sm text-muted-foreground">{t("There is no sound or video in this folder.")}</p>}
      {listing && listing.entries.length > 0 && (
        <ul className="max-h-80 overflow-y-auto">
          {listing.entries.map((entry) => (
            <li key={entry.name}>
              <EntryButton entry={entry} isDisabled={fetching !== null} onOpen={() => void open(entry)} />
            </li>
          ))}
        </ul>
      )}
      {listing?.isCut && <p className="text-sm text-muted-foreground">{t("Only the first {count} are shown.", { count: listing.entries.length })}</p>}
    </div>
  );
}

function Waiting({ text }: { text: string }) {
  return (
    <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
      <LoaderCircle className="size-4 shrink-0 animate-spin" aria-hidden="true" />
      {text}
    </p>
  );
}

// Looks into the folders that somebody chose on the linked computer, and brings a file from there
// into this browser.
export function ComputerFiles({ computer: given, onSelect }: { computer: ComputerView; onSelect: (file: File) => void }) {
  const t = useT();
  const [place, setPlace] = useState<Place | null>(null);
  const { computer, isSilent } = useComputer(given, { isNeeded: true, onChange: () => {} });
  const { name } = computer;
  const { folders, isHere } = useFolders(computer);

  if (!computer.isOnline) {
    const { connection, power } = describeComputer(computer, isSilent);
    return isSilent ? (
      <Message>{power ? `${t(connection)}. ${t(power)}` : t(connection)}</Message>
    ) : (
      <Waiting text={power ? `${t(connection)} ${t(power)}` : t(connection)} />
    );
  }
  if (!folders) {
    return (
      <Message>
        {t("The app on {name} is too old for this.", { name })} <Link href={SETUP_STEPS.link.href}>{t("Get the new version")}</Link>
      </Message>
    );
  }
  if (folders.length === 0) {
    if (isHere) {
      return (
        <div className="space-y-3">
          <p className="text-sm">{t("Choose the folder with your recordings. Then you can use them here, and from your phone.")}</p>
          <FolderButtons folders={folders} />
        </div>
      );
    }
    return (
      <p className="text-sm">
        {t("No folder is chosen yet. Open the app Voice TTS on {name}, press “Choose a folder” on this same page and pick the one with your recordings. It appears here by itself.", { name })}
      </p>
    );
  }
  // It may have been taken away on the computer.
  if (place && folders.some(({ id }) => id === place.folder.id)) {
    return <FolderView key={[place.folder.id, ...place.path].join("/")} place={place} onPlace={setPlace} onSelect={onSelect} />;
  }
  return (
    <ul>
      {folders.map((folder) => (
        <li key={folder.id}>
          <EntryButton entry={{ name: folder.name, isFolder: true, bytes: 0 }} isDisabled={false} onOpen={() => setPlace({ folder, path: [] })} />
        </li>
      ))}
    </ul>
  );
}
