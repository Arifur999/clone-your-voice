"use client";

import { useState } from "react";
import { deleteConnectionAction } from "@/app/_actions/connection.actions";
import { DeleteButton } from "@/components/shared/DeleteButton";
import { Button } from "@/components/ui/button";
import { getAllModels, PROVIDERS } from "@/lib/providers/catalog";
import type { PublicConnection } from "@/types/tts.types";
import { ConnectionForm } from "./ConnectionForm";

export function ConnectionCard({ connection }: { connection: PublicConnection }) {
  const [isEditing, setIsEditing] = useState(false);
  const needsKey = !connection.hasKey && !PROVIDERS[connection.provider].isCustom;

  return (
    <li className="space-y-4 rounded-lg border p-4">
      <div className="flex items-center gap-2">
        <div className="mr-auto min-w-0">
          <p className="truncate font-medium">{connection.name}</p>
          <p className="text-sm break-words text-muted-foreground">
            {getAllModels(connection)
              .map((model) => model.label)
              .join(", ")}
          </p>
          {needsKey && <p className="text-sm text-destructive">The saved key can no longer be read. Enter it again.</p>}
        </div>
        {!isEditing && (
          <Button variant="outline" onClick={() => setIsEditing(true)}>
            Edit
          </Button>
        )}
        <DeleteButton
          label="Remove API"
          title={`Remove ${connection.name}?`}
          consequence="The saved key is deleted from the app. Voices in your account there and audio you already made stay."
          action={() => deleteConnectionAction(connection.id)}
        />
      </div>
      {isEditing && <ConnectionForm connection={connection} onClose={() => setIsEditing(false)} />}
    </li>
  );
}
