---
name: react-state-type-consistency
description: React state type consistency - always use string for row IDs from DB to avoid comparison bugs
type: feedback
---

# React State Type Consistency Pattern

## Rule
When storing row IDs (like `Urut`, `NoBukti`, `MyID`) in React state that come from a database query, always use **string type** and compare as **string**.

## Why
- Database columns like `Urut` in `dbTransaksi` are returned as numbers from `Number(d.Urut)`
- But if the DB returns it as a string, or if there's any conversion, comparison `stateValue === urutNumber` fails
- This caused `isEditing` to always be `false` even after clicking Edit

## How to Apply
```typescript
// WRONG: Type mismatch causes comparison failure
const [editingUrut, setEditingUrut] = useState<number | null>(null);
// ...
const isEditing = editingUrut === urut; // urut might be string, editingUrut is number

// CORRECT: Always use string for IDs
const [editingUrut, setEditingUrut] = useState<string | null>(null);
// ...
const isEditing = String(editingUrut) === String(urut);
const urutStr = String(urutVal);
setEditingUrut(urutStr);
editingUrutRef.current = urutStr;
```

## Also applies to
- `NoBukti`, `MyID`, any primary/foreign key IDs
- When storing IDs from database in React state
- Always use `String()` for both sides of comparison

## Context
KasBank detail line edit bug (May 2026) - edit button visible but inputs never showed because `isEditing` was always false.