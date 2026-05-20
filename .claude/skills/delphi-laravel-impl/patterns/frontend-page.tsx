# Acc Frontend: No Per-Module Pages

> **⚠️ NOT APPLICABLE for Acc** — Acc uses Dynamic Rendering Engine, not per-module pages.
> See: `references/acc-architecture.md`

---

## KSP Pattern (NOT used in Acc)

```typescript
// KSP has per-module pages — NOT USED in Acc
export function {Module}Page() { ... }
```

This pattern is for KSP projects where each module has its own page.
**Acc does NOT use this pattern.**

---

## Acc Pattern: GenericTableRenderer

Acc uses shared `GenericTableRenderer` component that receives JSON contract:

```typescript
// fe-acc/components/GenericTableRenderer.tsx
interface Props {
  kodeMenu: string;
  onSelect?: (myId: string) => void;
}

export function GenericTableRenderer({ kodeMenu, onSelect }: Props) {
  const { data, isLoading } = useTransList(kodeMenu);

  if (isLoading) return <LoadingSpinner />;
  if (!data) return <EmptyState />;

  return (
    <table>
      <thead>
        <tr>
          {data.columns.map(col => (
            <th key={col.field}>{col.label}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {data.rows.map(row => (
          <tr key={row.MyID}>
            {data.columns.map(col => (
              <td key={col.field}>
                {renderCell(col.type, row[col.field])}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
```

---

## Route Pattern (Acc)

```typescript
// fe-acc/app/trans/[kodeMenu]/page.tsx
// Single route handles ALL modules via kodeMenu

export default function TransPage({ params }: { params: { kodeMenu: string } }) {
  const decoded = decodeURIComponent(params.kodeMenu);
  return <GenericTableRenderer kodeMenu={decoded} />;
}
```

**Note:** No `fe-acc/features/` per-module folders.

---

## Migration Implication

When migrating from Delphi:
- DO NOT create `{Module}Page.tsx`
- DO NOT create `use{Module}s()` hooks
- Create backend Service + Controller + Route
- Frontend: use/generate `GenericTableRenderer` if not exists

---

## If GenericTableRenderer Not Exists Yet

Create it as shared component:

```typescript
// fe-acc/components/GenericTableRenderer.tsx
export function GenericTableRenderer({ kodeMenu }: { kodeMenu: string }) {
  // Implement dynamic table rendering from JSON contract
  // See: references/acc-architecture.md
}
```

---

## Reference

- `references/acc-architecture.md` — JSON contract schema
- `references/traceability-schema.md` — Delphi → Acc mapping
- `gotchas.md` gotcha #12 — No per-module pages