"use client";

import { RouteError } from "@/components/RouteError";

export default function ChatRouteError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return <RouteError error={error} retry={retry} what="the chat" />;
}
