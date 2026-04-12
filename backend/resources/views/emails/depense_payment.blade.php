<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<style>
  body { font-family: Arial, sans-serif; background: #f3f4f6; margin: 0; padding: 0; }
  .wrap { max-width: 560px; margin: 30px auto; background: #fff; border-radius: 12px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.08); }
  .top { background: linear-gradient(135deg, #1e3a5f 0%, #152d4a 100%); padding: 28px 32px; }
  .top-brand { color: #fff; font-size: 20px; font-weight: 700; }
  .top-sub { color: rgba(255,255,255,0.55); font-size: 12px; margin-top: 2px; }
  .body { padding: 28px 32px; }
  .greeting { font-size: 16px; font-weight: 600; color: #111827; margin-bottom: 12px; }
  .intro { font-size: 14px; color: #374151; margin-bottom: 20px; line-height: 1.6; }
  .amount-box { background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 10px; padding: 18px 22px; text-align: center; margin-bottom: 22px; }
  .amount-label { font-size: 11px; color: #6b7280; text-transform: uppercase; letter-spacing: 0.07em; margin-bottom: 6px; }
  .amount-value { font-size: 28px; font-weight: 800; color: #166534; }
  .details { background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 14px 18px; margin-bottom: 22px; }
  .detail-row { display: flex; justify-content: space-between; padding: 5px 0; font-size: 13px; border-bottom: 1px solid #f3f4f6; }
  .detail-row:last-child { border-bottom: none; }
  .detail-label { color: #6b7280; }
  .detail-value { font-weight: 600; color: #111827; }
  .note { font-size: 12px; color: #9ca3af; text-align: center; margin-top: 20px; }
  .footer { background: #f9fafb; padding: 16px 32px; text-align: center; font-size: 11px; color: #9ca3af; border-top: 1px solid #e5e7eb; }
</style>
</head>
<body>
<div class="wrap">
  <div class="top">
    <div class="top-brand">CoproGest</div>
    <div class="top-sub">Gestion de copropriété</div>
  </div>
  <div class="body">
    <div class="greeting">Bonjour {{ $prestataire->name ?? '' }},</div>
    <p class="intro">
      Votre paiement a bien été enregistré. Vous trouverez ci-joint le reçu officiel en format PDF.
    </p>

    <div class="amount-box">
      <div class="amount-label">Montant payé</div>
      <div class="amount-value">{{ number_format($depense->montant, 2, ',', ' ') }} DH</div>
    </div>

    <div class="details">
      <div class="detail-row">
        <span class="detail-label">Référence</span>
        <span class="detail-value">{{ $ref }}</span>
      </div>
      <div class="detail-row">
        <span class="detail-label">Dépense</span>
        <span class="detail-value">{{ $depense->libelle ?? '—' }}</span>
      </div>
      @if($incident)
      <div class="detail-row">
        <span class="detail-label">Incident</span>
        <span class="detail-value">#{{ $incident->id_incident }} — {{ $incident->titre }}</span>
      </div>
      @endif
      @if($immeuble)
      <div class="detail-row">
        <span class="detail-label">Immeuble</span>
        <span class="detail-value">{{ $immeuble->nom }}</span>
      </div>
      @endif
      <div class="detail-row">
        <span class="detail-label">Date de paiement</span>
        <span class="detail-value">{{ $depense->date_paiement ? \Carbon\Carbon::parse($depense->date_paiement)->format('d/m/Y') : '—' }}</span>
      </div>
      <div class="detail-row">
        <span class="detail-label">Payé par</span>
        <span class="detail-value">{{ $paidBy->name ?? '—' }}</span>
      </div>
    </div>

    <p class="note">Le reçu PDF est en pièce jointe. Vous pouvez également le télécharger depuis votre espace CoproGest.</p>
  </div>
  <div class="footer">
    Ce message est généré automatiquement par CoproGest. Ne pas répondre à cet e-mail.
  </div>
</div>
</body>
</html>
