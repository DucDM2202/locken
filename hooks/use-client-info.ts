"use client";

import { useSyncExternalStore } from "react";

const noop = () => () => {};

/** true khi đã chạy trên trình duyệt (sau hydrate), false lúc render trên server. */
export function useIsClient() {
  return useSyncExternalStore(noop, () => true, () => false);
}

export type OS = "ios" | "android" | "other";

export function detectOS(): OS {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua) || (ua.includes("Mac") && "ontouchend" in document)) return "ios";
  if (/Android/.test(ua)) return "android";
  return "other";
}

export function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}
