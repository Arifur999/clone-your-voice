"use server";

import { runAction } from "@/lib/runAction";
import { z } from "@/lib/zod";
import { startUpload } from "@/services/uploads.services";
import type { ActionResult } from "@/types/tts.types";

export const startUploadAction = async (): Promise<ActionResult<{ id: string; url: string }>> =>
  runAction(z.undefined(), undefined, "The upload could not be started.", async (_, user) => ({
    status: "success",
    message: "Ready to upload",
    data: await startUpload(user),
  }));
