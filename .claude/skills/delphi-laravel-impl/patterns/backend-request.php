<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/**
 * {Module}Request — Acc Validation Rules
 *
 * For modules that need per-module FormRequest validation.
 * Most validation happens in TransactionApprovalService.
 *
 * Migrated from: Delphi validation (FieldExit events, Check routines)
 */
class {Module}Request extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        // Check DBFLMENU permission
        $user = JWTAuth::parseToken()->authenticate();
        $kodeMenu = $this->route('kodeMenu');

        $access = DB::table('DBFLMENU')
            ->where('USERID', $user->USERID)
            ->where('L1', $kodeMenu)
            ->first();

        // ISTAMBAH = add, ISKOREKSI = edit, ISHAPUS = delete
        $action = match ($this->method()) {
            'POST' => 'ISTAMBAH',
            'PUT', 'PATCH' => 'ISKOREKSI',
            'DELETE' => 'ISHAPUS',
            default => null,
        };

        if ($action && !$access?->$action) {
            return false;
        }

        return true;
    }

    /**
     * Get validation rules that apply to the request.
     */
    public function rules(): array
    {
        return [
            'NoBukti' => 'required|string|max:50',
            'TglTrans' => 'required|date',
            'Nominal' => 'required|numeric|min:0',
            'Keterangan' => 'nullable|string|max:500',
            'Detail' => 'required|array|min:1',
            'Detail.*.KodePerk' => 'required|string',
            'Detail.*.Debit' => 'nullable|numeric|min:0',
            'Detail.*.Kredit' => 'nullable|numeric|min:0',
        ];
    }

    /**
     * Custom messages for validator errors.
     */
    public function messages(): array
    {
        return [
            'NoBukti.required' => 'Nomor bukti wajib diisi',
            'TglTrans.required' => 'Tanggal transaksi wajib diisi',
            'Nominal.required' => 'Nominal wajib diisi',
            'Nominal.min' => 'Nominal tidak boleh negatif',
            'Detail.required' => 'Detail transaksi minimal 1 baris',
            'Detail.*.KodePerk.required' => 'Kode perkiraan wajib diisi',
        ];
    }

    /**
     * Additional validation: D/K balance
     */
    public function withValidator($validator): void
    {
        $validator->after(function ($validator) {
            $details = $this->input('Detail', []);

            $totalDebit = 0;
            $totalKredit = 0;

            foreach ($details as $i => $detail) {
                $debit = floatval($detail['Debit'] ?? 0);
                $kredit = floatval($detail['Kredit'] ?? 0);

                // Each row must be either debit OR kredit, not both
                if ($debit > 0 && $kredit > 0) {
                    $validator->errors()->add(
                        "Detail.$i",
                        'Tidak boleh isi Debit dan Kredit sekaligus'
                    );
                }

                $totalDebit += $debit;
                $totalKredit += $kredit;
            }

            // Total Debit must equal Total Kredit
            if (abs($totalDebit - $totalKredit) > 0.01) {
                $validator->errors()->add(
                    'Detail',
                    "Total Debit (Rp " . number_format($totalDebit) . ") tidak sama dengan Kredit (Rp " . number_format($totalKredit) . ")"
                );
            }
        });
    }
}

/**
 * ApprovalRequest — Validation for approval actions
 */
class ApprovalRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;  // Auth checked by middleware
    }

    public function rules(): array
    {
        return [
            'myIds' => 'required|array|min:1|max:500',
            'myIds.*' => 'required|string',
        ];
    }

    public function messages(): array
    {
        return [
            'myIds.required' => 'Pilih minimal 1 transaksi',
            'myIds.max' => 'Maksimal 500 transaksi per batch',
        ];
    }
}

/**
 * CancelRequest — Validation for cancel action
 */
class CancelRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'reason' => 'nullable|string|max:500',
        ];
    }
}