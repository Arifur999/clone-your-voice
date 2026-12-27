"use client";

import { useState } from "react";
import { Field } from "@/components/shared/Field";
import { useT } from "@/components/shared/Language";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toLoginName } from "@/lib/userName";
import type { UserSummary } from "@/types/user.types";
import { UserCard } from "./UserCard";

const PAGE_LENGTH = 20;

export function UserList({ users }: { users: UserSummary[] }) {
  const t = useT();
  const [wanted, setWanted] = useState("");
  const [shown, setShown] = useState(PAGE_LENGTH);
  const found = users.filter(({ name }) => toLoginName(name).includes(toLoginName(wanted)));

  return (
    <div className="space-y-4">
      {users.length > PAGE_LENGTH && (
        <Field id="find-user" label={t("Find a user")}>
          <Input id="find-user" type="search" value={wanted} onChange={(event) => setWanted(event.target.value)} autoComplete="off" />
        </Field>
      )}
      {found.length === 0 && <p className="text-sm text-muted-foreground">{t("Nobody here has this name.")}</p>}
      <ul className="space-y-3">
        {found.slice(0, shown).map((user) => (
          <UserCard key={user.id} user={user} />
        ))}
      </ul>
      {found.length > shown && (
        <Button type="button" variant="outline" onClick={() => setShown(shown + PAGE_LENGTH)}>
          {t("Show more")}
        </Button>
      )}
    </div>
  );
}
