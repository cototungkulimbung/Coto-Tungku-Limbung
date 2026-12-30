# Security Spec — Warung Coto Tungku Haji Itung

## 1. Data Invariants
- Seluruh data berada di bawah `/users/{userId}/...` dan hanya dapat diakses oleh pemilik sah (`request.auth.uid == userId && request.auth.token.email_verified == true`).
- Setiap dokumen wajib memiliki `ownerId == request.auth.uid` yang tidak dapat diubah (`immutable`) setelah dibuat.
- Nominal transaksi harus angka positif (`> 0`), tidak melebihi batas wajar (`<= 10_000_000_000`).
- Pada `debts`, `paidAmount` harus selalu berada pada rentang `0 <= paidAmount <= totalAmount`. Status `paid` bersifat terminal dan mengunci perubahan lebih lanjut (mencegah manipulasi catatan yang sudah lunas).
- Pada `cashClosings`, pemasukan dipisah ketat antara `systemCashIn` (tunai) dan `systemNonCashIn` (QRIS + transfer), sehingga rekonsiliasi fisik laci tidak tercampur dengan transaksi non-tunai.
- Pada `backups`, dokumen bersifat append-only (tidak boleh di-update) agar log snapshot integritas SHA-256 tidak dapat diubah.
- Semua timestamp (`createdAt`, `updatedAt`) wajib sama dengan `request.time`.

## 2. Dirty Dozen Adversarial Payloads
1. **Cross-tenant Read**: UID `attacker` mencoba membaca `/users/owner/transactions/tx1` → `PERMISSION_DENIED`.
2. **Unverified Email Write**: Token dengan `email_verified: false` mencoba menulis transaksi → `PERMISSION_DENIED`.
3. **Owner Spoofing on Create**: Payload menyertakan `ownerId: "other-uid"` → `PERMISSION_DENIED`.
4. **Shadow Field Injection**: Payload transaksi menyertakan `isAdmin: true` → `PERMISSION_DENIED`.
5. **Negative Transaction Amount**: `amount: -50000` → `PERMISSION_DENIED`.
6. **Oversized Note String**: `note` dengan panjang 1000 karakter (`> 300`) → `PERMISSION_DENIED`.
7. **Invalid Payment Method**: `paymentMethod: "crypto"` → `PERMISSION_DENIED`.
8. **Malformed Document ID**: `txId` mengandung spasi/karakter berbahaya atau `> 128` karakter → `PERMISSION_DENIED`.
9. **Overpayment on Debt**: `paidAmount: 500000` saat `totalAmount: 300000` → `PERMISSION_DENIED`.
10. **Terminal State Bypass**: Mengubah dokumen `debts` yang sudah berstatus `paid` → `PERMISSION_DENIED`.
11. **Client Timestamp Forgery**: Mengirim `createdAt` mundur 1 tahun dari `request.time` → `PERMISSION_DENIED`.
12. **Backup Tampering**: Mencoba `update` pada `/users/{uid}/backups/{backupId}` → `PERMISSION_DENIED`.
