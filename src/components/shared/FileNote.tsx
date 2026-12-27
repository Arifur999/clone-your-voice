import { useT } from "@/components/shared/Language";
import { Message } from "@/components/shared/Message";

const toMegabytes = (bytes: number) => bytes / 1024 / 1024;
const toSize = (bytes: number) => (toMegabytes(bytes) < 0.1 ? `${Math.ceil(bytes / 1024)} KB` : `${toMegabytes(bytes).toFixed(1)} MB`);

// Says which file is picked, or that it is too big. Forms check the size themselves because a
// request over the limit is cut off before the action can answer.
export function FileNote({ file, maxBytes, emptyText }: { file: File | null; maxBytes: number; emptyText: string }) {
  const t = useT();
  if (!file) return <p className="text-sm text-muted-foreground">{emptyText}</p>;

  return (
    <>
      <p className="text-sm break-all text-muted-foreground">
        {file.name}, {toSize(file.size)}
      </p>
      {file.size > maxBytes && <Message isError>{t("This file is over {megabytes} MB. Cut it into shorter parts or save it smaller.", { megabytes: toMegabytes(maxBytes) })}</Message>}
    </>
  );
}
