---
name: sql-not-null-defaults
description: Always provide defaults for NOT NULL columns in UPDATE/INSERT operations
type: feedback
---

# SQL NOT NULL Column Handling Pattern

## Rule
When updating/inserting records to SQL Server, always provide default values for columns that are NOT NULL, even if they're not in the form.

## Why
- Laravel's `ConvertEmptyStringsToNull` middleware converts empty strings to NULL
- SQL Server rejects NULL for NOT NULL columns (e.g., `Keterangan` in `dbTransaksi`)
- This caused 500 error: "Cannot insert the value NULL into column 'Keterangan'"

## How to Apply
```php
// WRONG: Only sets fields that are present, Keterangan becomes NULL
foreach ($allowedFields as $f) {
    if (array_key_exists($f, $fields)) {
        $updateFields[$f] = $fields[$f];
    }
}

// CORRECT: Explicitly set defaults for NOT NULL columns
foreach ($allowedFields as $f) {
    if (array_key_exists($f, $fields)) {
        $updateFields[$f] = $fields[$f];
    } elseif ($f === 'Keterangan') {
        // Keterangan is NOT NULL, default to empty string
        $updateFields['Keterangan'] = '';
    }
}
```

## Alternative: Use COALESCE in SQL
```php
DB::statement("
    UPDATE dbTransaksi
    SET Devisi = COALESCE(?, Devisi),
        Perkiraan = COALESCE(?, Perkiraan),
        Keterangan = COALESCE(?, '')
    WHERE NoBukti = ? AND Urut = ?
", [$fields['Devisi'] ?? null, $fields['Perkiraan'] ?? null, $fields['Keterangan'] ?? '', $noBukti, $urut]);
```

## Context
KasBank updateLine in KasBankService.php (May 2026) - UPDATE failed because Keterangan column is NOT NULL but Laravel converted empty input to NULL.