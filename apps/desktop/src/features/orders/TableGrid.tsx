import { FloorBoard, type FloorMatch, type FloorSection } from "@ai-pos/ui";
import type { ReactNode } from "react";

/** Responsive table collection — wraps shared FloorBoard search/section/status tools. */
export function TableGrid<T extends FloorMatch>({
  sections,
  items,
  empty,
  renderItem,
}: {
  sections: FloorSection[];
  items: T[];
  empty?: string;
  renderItem: (item: T) => ReactNode;
}) {
  return <FloorBoard sections={sections} items={items} empty={empty} renderItem={renderItem} />;
}
