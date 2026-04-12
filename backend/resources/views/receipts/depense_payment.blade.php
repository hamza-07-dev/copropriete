<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: DejaVu Sans, Arial, sans-serif; font-size: 13px; color: #1a1a2e; background: #fff; }
  .page { padding: 40px 48px; }

  .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 32px; border-bottom: 3px solid #1e3a5f; padding-bottom: 20px; }
  .brand { font-size: 22px; font-weight: 700; color: #1e3a5f; letter-spacing: -0.5px; }
  .brand-sub { font-size: 11px; color: #6b7280; margin-top: 3px; }
  .receipt-label { text-align: right; }
  .receipt-title { font-size: 18px; font-weight: 700; color: #1e3a5f; }
  .receipt-ref { font-size: 12px; color: #6b7280; margin-top: 4px; }
  .badge { display: inline-block; background: #dcfce7; color: #166534; border: 1px solid #bbf7d0; border-radius: 6px; padding: 3px 10px; font-size: 11px; font-weight: 700; letter-spacing: 0.04em; margin-top: 6px; }

  .section { margin-bottom: 24px; }
  .section-title { font-size: 11px; font-weight: 700; color: #6b7280; text-transform: uppercase; letter-spacing: 0.07em; margin-bottom: 10px; }

  .info-grid { display: flex; gap: 24px; flex-wrap: wrap; }
  .info-block { flex: 1; min-width: 180px; background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 14px 18px; }
  .info-label { font-size: 10px; font-weight: 700; color: #9ca3af; text-transform: uppercase; letter-spacing: 0.06em; margin-bottom: 4px; }
  .info-value { font-size: 14px; font-weight: 600; color: #111827; }

  .amount-box { background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 10px; padding: 18px 24px; text-align: center; margin-bottom: 24px; }
  .amount-label { font-size: 11px; color: #6b7280; text-transform: uppercase; letter-spacing: 0.07em; margin-bottom: 6px; }
  .amount-value { font-size: 32px; font-weight: 800; color: #166534; }
  .amount-currency { font-size: 18px; font-weight: 600; color: #166534; margin-left: 6px; }

  table.detail { width: 100%; border-collapse: collapse; }
  table.detail th { background: #1e3a5f; color: #fff; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; padding: 9px 14px; text-align: left; }
  table.detail td { padding: 10px 14px; border-bottom: 1px solid #f3f4f6; font-size: 13px; }
  table.detail tr:last-child td { border-bottom: none; }

  .footer { margin-top: 40px; padding-top: 16px; border-top: 1px solid #e5e7eb; text-align: center; font-size: 11px; color: #9ca3af; }
  .footer strong { color: #374151; }
</style>
</head>
<body>
<div class="page">

  <!-- Header -->
  <div class="header">
    <div>
      <div class="brand">CoproGest</div>
      <div class="brand-sub">Gestion de copropriété</div>
    </div>
    <div class="receipt-label">
      <div class="receipt-title">Reçu de paiement</div>
      <div class="receipt-ref">Réf. DEP-{{ str_pad($depense->id_depense, 5, '0', STR_PAD_LEFT) }}</div>
      <div class="badge">✓ PAYÉ</div>
    </div>
  </div>

  <!-- Amount -->
  <div class="amount-box">
    <div class="amount-label">Montant total payé</div>
    <div>
      <span class="amount-value">{{ number_format($depense->montant, 2, ',', ' ') }}</span>
      <span class="amount-currency">DH</span>
    </div>
  </div>

  <!-- Prestataire & Payment info -->
  <div class="section">
    <div class="section-title">Informations du bénéficiaire</div>
    <div class="info-grid">
      <div class="info-block">
        <div class="info-label">Prestataire</div>
        <div class="info-value">{{ $prestataire->name ?? '—' }}</div>
      </div>
      <div class="info-block">
        <div class="info-label">Email</div>
        <div class="info-value">{{ $prestataire->email ?? '—' }}</div>
      </div>
      <div class="info-block">
        <div class="info-label">Date de paiement</div>
        <div class="info-value">{{ $depense->date_paiement ? \Carbon\Carbon::parse($depense->date_paiement)->format('d/m/Y') : '—' }}</div>
      </div>
      <div class="info-block">
        <div class="info-label">Payé par</div>
        <div class="info-value">{{ $paidBy->name ?? '—' }}</div>
      </div>
    </div>
  </div>

  <!-- Depense details -->
  <div class="section">
    <div class="section-title">Détail de la dépense</div>
    <table class="detail">
      <thead>
        <tr>
          <th>Libellé</th>
          <th>Catégorie</th>
          <th>Incident</th>
          <th>Immeuble</th>
          <th style="text-align:right">Montant (DH)</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>{{ $depense->libelle ?? '—' }}</td>
          <td>{{ $depense->categorie ?? '—' }}</td>
          <td>
            @if($incident)
              #{{ $incident->id_incident }} — {{ $incident->titre }}
            @else
              —
            @endif
          </td>
          <td>{{ $immeuble?->nom ?? '—' }}</td>
          <td style="text-align:right; font-weight:700">{{ number_format($depense->montant, 2, ',', ' ') }}</td>
        </tr>
      </tbody>
    </table>
  </div>

  @if($depense->description)
  <div class="section">
    <div class="section-title">Description des travaux</div>
    <div style="background:#f9fafb; border:1px solid #e5e7eb; border-radius:8px; padding:12px 16px; font-size:13px; color:#374151; line-height:1.6;">
      {{ $depense->description }}
    </div>
  </div>
  @endif

  <!-- Footer -->
  <div class="footer">
    <p>Ce document est généré automatiquement par <strong>CoproGest</strong> et constitue un justificatif de paiement officiel.</p>
    <p style="margin-top:4px;">Émis le {{ now()->format('d/m/Y à H:i') }}</p>
  </div>

</div>
</body>
</html>
