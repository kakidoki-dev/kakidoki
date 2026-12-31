"use client";

import { useEffect } from "react";
import { markNotificationsRead } from "../app/social-actions";

// Runs once the list is on screen, so the new ones stay highlighted this visit.
export default function MarkRead({ before }: { before: string }) {
  useEffect(() => {
    void markNotificationsRead(before);
  }, [before]);

  return null;
}
