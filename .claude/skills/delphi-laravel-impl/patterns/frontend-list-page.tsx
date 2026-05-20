# Acc Frontend: No Per-Module List Page

> **⚠️ NOT APPLICABLE for Acc** — Acc uses Dynamic Rendering Engine, not per-module list pages.
> See: `references/acc-architecture.md`

---

## KSP Pattern (NOT used in Acc)

```typescript
// KSP has per-module list pages — NOT USED in Acc
export function {Module}Page() {
  // Grid with filters, tabs, expandable rows
}
```

This pattern is for KSP projects where each module has its own list page.
**Acc does NOT use this pattern.**

---

## Acc Pattern: Dynamic Batch Table

Acc's `GenericTableRenderer` handles list + batch selection in one component:

```typescript
// fe-acc/components/GenericBatchTable.tsx
interface Props {
  kodeMenu: string;
}

export function GenericBatchTable({ kodeMenu }: Props) {
  const { data, isLoading } = useTransList(kodeMenu);
  const { selectedIds, toggleSelect, clearSelection } = useSelectionStore();

  // Batch approve button
  const batchApprove = useBatchApprove();

  const handleBatchApprove = async () => {
    if (selectedIds.size === 0) return;
    await batchApprove.mutateAsync(Array.from(selectedIds));
    clearSelection();
  };

  return (
    <div>
      {/* Toolbar */}
      <div className="flex justify-between mb-4">
        <span>{data?.rows?.length ?? 0} data</span>
        <div className="flex gap-2">
          {selectedIds.size > 0 && (
            <button onClick={handleBatchApprove}>
              Otorisasi {selectedIds.size} item
            </button>
          )}
          <button onClick={clearSelection}>Clear</button>
        </div>
      </div>

      {/* Table with batch selection */}
      <table>
        <thead>
          <tr>
            <th><input type="checkbox" onChange={toggleAll} /></th>
            {data?.columns?.map(col => (
              <th key={col.field}>{col.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data?.rows?.map(row => (
            <tr key={row.MyID} className={row.isLocked ? 'opacity-50' : ''}>
              <td>
                <input
                  type="checkbox"
                  checked={selectedIds.has(row.MyID)}
                  onChange={() => toggleSelect(row.MyID)}
                  disabled={row.isLocked}
                />
              </td>
              {data.columns.map(col => (
                <td key={col.field}>{row[col.field]}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
```

---

## Zustand Selection Store (Acc)

```typescript
// fe-acc/store/selectionStore.ts
interface SelectionState {
  selectedIds: Set<string>;
  toggleSelect: (myId: string) => void;
  clearSelection: () => void;
  selectAll: (myIds: string[]) => void;
}

export const useSelectionStore = create<SelectionState>((set) => ({
  selectedIds: new Set(),
  toggleSelect: (myId) => set(state => {
    const next = new Set(state.selectedIds);
    next.has(myId) ? next.delete(myId) : next.add(myId);
    return { selectedIds: next };
  }),
  clearSelection: () => set({ selectedIds: new Set() }),
  selectAll: (myIds) => set({ selectedIds: new Set(myIds) }),
}));
```

---

## Migration Implication

When migrating from Delphi `cxGrid` with batch selection:
- DO NOT create `{Module}ListPage.tsx`
- Create `GenericBatchTable` component if not exists
- Create `selectionStore.ts` (Zustand)
- Create TanStack Query hooks `useTransList`, `useBatchApprove`

---

## Reference

- `references/acc-architecture.md` — JSON contract schema
- `references/traceability-schema.md` — Delphi → Acc mapping
- `gotchas.md` gotcha #11 — Batch approve chunking