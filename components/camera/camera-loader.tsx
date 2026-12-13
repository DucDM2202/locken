"use client";

import dynamic from "next/dynamic";

// Camera chỉ có ý nghĩa trên trình duyệt: không render trên server
export const CameraLoader = dynamic(
  () => import("./camera-capture").then((m) => m.CameraCapture),
  {
    ssr: false,
    loading: () => (
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-3">
        <div className="pt-safe h-14" />
        <div className="aspect-square w-full animate-pulse rounded-[2rem] bg-neutral-900" />
      </div>
    ),
  },
);
