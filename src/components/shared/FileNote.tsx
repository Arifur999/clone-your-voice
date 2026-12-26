import { Message } from "@/components/shared/Message";

const toMegabytes = (bytes: number) => bytes / 1024 / 1024;

// Says which file is picked, or that it is too big. Forms check the size themselves because a
// request over the limit is cut off before the action can answer.
export function FileNote({ file, maxBytes, emptyText }: { file: File | null; maxBytes: number; emptyText: string }) {
  if (!file) return <p className="text-sm text-muted-foreground">{emptyText}</p>;

  return (
    <>
      <p className="text-sm break-all text-muted-foreground">
        {file.name}, {toMegabytes(file.size).toFixed(1)} MB
      </p>
      {file.size > maxBytes && <Message isError>This file is over {toMegabytes(maxBytes)} MB. Cut it into shorter parts or save it smaller.</Message>}
    </>
  );
}
