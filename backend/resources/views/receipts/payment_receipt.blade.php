<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: DejaVu Sans, Arial, sans-serif; font-size: 12px; color: #1f2937; background: #fff; }

  .page { padding: 40px 48px; max-width: 680px; margin: 0 auto; }

  /* Header */
  .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #1e40af; padding-bottom: 20px; margin-bottom: 28px; }
  .brand { }
  .brand-name { font-size: 22px; font-weight: 700; color: #1e40af; letter-spacing: -0.5px; }
  .brand-sub  { font-size: 11px; color: #6b7280; margin-top: 2px; }
  .doc-label  { text-align: right; }
  .doc-title  { font-size: 18px; font-weight: 700; color: #111827; text-transform: uppercase; letter-spacing: 1px; }
  .doc-ref    { font-size: 11px; color: #6b7280; margin-top: 4px; }

  /* Status banner */
  .paid-badge { background: #dcfce7; border: 1.5px solid #bbf7d0; color: #166534; text-align: center; padding: 10px 0; border-radius: 8px; font-size: 13px; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; margin-bottom: 28px; }

  /* Amount box */
  .amount-box { background: #f0fdf4; border: 1.5px solid #bbf7d0; border-radius: 10px; padding: 18px 24px; margin-bottom: 28px; display: flex; justify-content: space-between; align-items: center; }
  .amount-label { font-size: 11px; font-weight: 700; color: #6b7280; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 4px; }
  .amount-value { font-size: 28px; font-weight: 800; color: #166534; }
  .amount-date  { text-align: right; }
  .amount-date-label { font-size: 11px; color: #6b7280; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 4px; font-weight: 700; }
  .amount-date-value { font-size: 14px; font-weight: 600; color: #374151; }

  /* Two-column info grid */
  .info-grid { display: flex; gap: 16px; margin-bottom: 24px; }
  .info-block { flex: 1; background: #f9fafb; border: 1px solid #f3f4f6; border-radius: 8px; padding: 14px 16px; }
  .info-block-title { font-size: 10px; font-weight: 700; color: #9ca3af; text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 10px; }
  .info-row { margin-bottom: 7px; }
  .info-row:last-child { margin-bottom: 0; }
  .info-key   { font-size: 10px; color: #9ca3af; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 1px; }
  .info-val   { font-size: 12px; font-weight: 600; color: #111827; }
  .info-val-light { font-size: 12px; color: #374151; }

  /* Detail table */
  .detail-table { width: 100%; border-collapse: collapse; margin-bottom: 24px; }
  .detail-table th { font-size: 10px; font-weight: 700; color: #6b7280; text-transform: uppercase; letter-spacing: 0.05em; padding: 8px 12px; border-bottom: 2px solid #e5e7eb; text-align: left; background: #f9fafb; }
  .detail-table td { padding: 10px 12px; border-bottom: 1px solid #f3f4f6; font-size: 12px; color: #374151; }
  .detail-table tr:last-child td { border-bottom: none; }
  .detail-table .total-row td { font-weight: 700; color: #111827; background: #f0fdf4; }

  /* Mode badge */
  .mode-badge { display: inline-block; background: #eff6ff; color: #1e40af; border: 1px solid #bfdbfe; border-radius: 4px; padding: 1px 8px; font-size: 10px; font-weight: 700; }

  /* Footer */
  .footer { border-top: 1px solid #e5e7eb; padding-top: 16px; margin-top: 8px; text-align: center; font-size: 10px; color: #9ca3af; line-height: 1.6; }
</style>
</head>
<body>
<div class="page">

  {{-- Header --}}
  <div class="header">
    <div class="brand">
      <div class="brand-name">CoproGest</div>
      <div class="brand-sub">Gestion de copropriété</div>
    </div>
    <div class="doc-label">
      <div class="doc-title">Reçu de paiement</div>
      <div class="doc-ref">{{ $reference }}</div>
    </div>
  </div>

  {{-- Paid badge --}}
  <div class="paid-badge">✓ Paiement confirmé</div>

  {{-- Amount + date --}}
  <div class="amount-box">
    <div>
      <div class="amount-label">Montant réglé</div>
      <div class="amount-value">{{ number_format((float) $paiement->montant, 2, ',', ' ') }} DH</div>
    </div>
    <div class="amount-date">
      <div class="amount-date-label">Date de paiement</div>
      <div class="amount-date-value">{{ $paidAt->format('d/m/Y') }}</div>
    </div>
  </div>

  {{-- Info grid --}}
  <div class="info-grid">
    {{-- Payeur --}}
    <div class="info-block">
      <div class="info-block-title">Payeur</div>
      <div class="info-row">
        <div class="info-key">Nom</div>
        <div class="info-val">{{ $utilisateur?->name ?? '—' }}</div>
      </div>
      <div class="info-row">
        <div class="info-key">Email</div>
        <div class="info-val-light">{{ $utilisateur?->email ?? '—' }}</div>
      </div>
      @if($lot)
      <div class="info-row">
        <div class="info-key">Lot</div>
        <div class="info-val">N° {{ $lot->numero_lot }}</div>
      </div>
      @endif
    </div>

    {{-- Immeuble / Charge --}}
    <div class="info-block">
      <div class="info-block-title">Bien concerné</div>
      @if($immeuble)
      <div class="info-row">
        <div class="info-key">Immeuble</div>
        <div class="info-val">{{ $immeuble->nom }}</div>
      </div>
      @if($immeuble->adresse)
      <div class="info-row">
        <div class="info-key">Adresse</div>
        <div class="info-val-light">{{ $immeuble->adresse }}</div>
      </div>
      @endif
      @endif
      <div class="info-row">
        <div class="info-key">Charge</div>
        <div class="info-val">{{ $charge->libelle ?? '—' }}</div>
      </div>
    </div>
  </div>

  {{-- Detail table --}}
  <table class="detail-table">
    <thead>
      <tr>
        <th>Désignation</th>
        <th>Référence paiement</th>
        <th>Mode</th>
        <th style="text-align:right">Montant</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>{{ $charge->libelle ?? 'Charge de copropriété' }}</td>
        <td>{{ $reference }}</td>
        <td><span class="mode-badge">{{ strtoupper($paiement->mode_paiement ?? '—') }}</span></td>
        <td style="text-align:right; font-weight:600; color:#166534">{{ number_format((float) $paiement->montant, 2, ',', ' ') }} DH</td>
      </tr>
      <tr class="total-row">
        <td colspan="3" style="text-align:right">Total réglé</td>
        <td style="text-align:right">{{ number_format((float) $paiement->montant, 2, ',', ' ') }} DH</td>
      </tr>
    </tbody>
  </table>

  {{-- Footer --}}
  <div class="footer">
    Ce reçu est généré automatiquement par CoproGest lors de la confirmation de votre paiement.<br>
    Il constitue une preuve de paiement valable. Référence : {{ $reference }} — Émis le {{ now()->format('d/m/Y') }}
  </div>

</div>
</body>
</html>
