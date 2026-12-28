import { compareNames } from "./media";
import { normalizePath, parentPath } from "./paths";
import type { DavItem } from "./types";

export type SortField = "name" | "modified";
export interface SortOrder {
  readonly field: SortField;
  readonly direction: "asc" | "desc";
}

export const DEFAULT_SORT: SortOrder = { field: "name", direction: "asc" };

export class DirectorySorts {
  private readonly overrides = new Map<string, SortOrder>();

  get(server: string, path: string): SortOrder {
    let dir = normalizePath(path);
    while (true) {
      const order = this.overrides.get(JSON.stringify([server, dir]));
      if (order) return order;
      if (dir === "/") return DEFAULT_SORT;
      dir = parentPath(dir);
    }
  }

  toggle(server: string, path: string, field: SortField): SortOrder {
    const dir = normalizePath(path);
    const key = JSON.stringify([server, dir]);
    const inherited = dir === "/" ? DEFAULT_SORT : this.get(server, parentPath(dir));
    const previous = this.overrides.get(key) || inherited;
    const descending = previous.field === field ? previous.direction === "asc" : field === "modified";
    const order: SortOrder = { field, direction: descending ? "desc" : "asc" };
    // Only a click in this folder can clear its override, never an ancestor change.
    if (order.field === inherited.field && order.direction === inherited.direction) {
      this.overrides.delete(key);
      return inherited;
    }
    this.overrides.set(key, order);
    return order;
  }
}

export function sortItems(items: DavItem[], order: SortOrder): DavItem[] {
  const sign = order.direction === "asc" ? 1 : -1;
  const times = new Map<DavItem, number>();
  if (order.field === "modified") {
    for (const item of items) {
      const time = Date.parse(item.modified || "");
      if (isFinite(time)) times.set(item, time);
    }
  }

  return items.sort((a, b) => {
    if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
    if (order.field === "modified") {
      const left = times.get(a);
      const right = times.get(b);
      if (left !== right) {
        if (left === undefined) return 1;
        if (right === undefined) return -1;
        return sign * (left - right);
      }
    }
    const byName = compareNames(a.name, b.name) || (a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
    return order.field === "name" ? sign * byName : byName;
  });
}
