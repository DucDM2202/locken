import { cookies } from "next/headers";

/** Chọn nhóm đang xem: ?g= trên URL, rồi cookie "g", rồi nhóm đầu tiên. Chỉ chọn trong nhóm user đang ở. */
export async function pickGroup<T extends { id: string }>(groups: T[], fromQuery?: string | string[]) {
  const q = typeof fromQuery === "string" ? fromQuery : undefined;
  const c = (await cookies()).get("g")?.value;
  return groups.find((g) => g.id === q) ?? groups.find((g) => g.id === c) ?? groups[0] ?? null;
}
