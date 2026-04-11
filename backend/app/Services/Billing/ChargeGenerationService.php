<?php

namespace App\Services\Billing;

use App\Models\Charge;
use App\Models\ChargeTemplate;
use App\Models\Lot;
use Carbon\Carbon;
use Illuminate\Support\Collection;

class ChargeGenerationService
{
    public function __construct(
        private readonly BillingAccessService $billingAccessService,
        private readonly ChargeStatusService $chargeStatusService
    ) {
    }

    public function generateForPeriod(?string $periodLabel = null): array
    {
        $period = $this->parsePeriod($periodLabel);
        $created = 0;
        $skipped = 0;

        ChargeTemplate::query()
            ->with('immeuble')
            ->active()
            ->where('charge_kind', 'fixed')
            ->where('recurrence', '!=', 'none')
            ->orderBy('id')
            ->chunkById(100, function ($templates) use ($period, &$created, &$skipped) {
                foreach ($templates as $template) {
                    if (!$this->shouldGenerateForPeriod($template, $period)) {
                        continue;
                    }

                    [$new, $dup] = $this->generateFromTemplate($template, $period);
                    $created += $new;
                    $skipped += $dup;
                }
            });

        return [
            'period' => $period->format('Y-m'),
            'created' => $created,
            'skipped' => $skipped,
        ];
    }

    public function generateFromTemplate(ChargeTemplate $template, Carbon $period): array
    {
        $periodLabel = $period->format('Y-m');
        $created = 0;
        $duplicates = 0;

        foreach ($this->targetsForTemplate($template) as $target) {
            $exists = Charge::query()
                ->where('template_id', $template->id)
                ->where('period_label', $periodLabel)
                ->where('id_immeuble', $template->immeuble_id)
                ->when(
                    $target['lot_id'],
                    fn ($query) => $query->where('lot_id', $target['lot_id']),
                    fn ($query) => $query->whereNull('lot_id')
                )
                ->exists();

            if ($exists) {
                $duplicates++;
                continue;
            }

            $charge = Charge::create([
                'template_id' => $template->id,
                'libelle' => $target['label'],
                'montant' => $target['amount'],
                'date_charge' => $period->copy()->startOfMonth()->toDateString(),
                'description' => $template->description,
                'type_charge' => $template->charge_kind,
                'periode' => $periodLabel,
                'id_immeuble' => $template->immeuble_id,
                'lot_id' => $target['lot_id'],
                'user_id' => $target['user_id'],
                'period_label' => $periodLabel,
                'due_date' => $this->dueDateFor($template, $period)->toDateString(),
                'charge_kind' => $template->charge_kind,
                'category' => $template->category,
                'source_type' => 'auto',
                'status' => 'published',
                'notes' => $template->description,
            ]);

            $this->chargeStatusService->sync($charge, false);
            $created++;
        }

        return [$created, $duplicates];
    }

    private function parsePeriod(?string $periodLabel): Carbon
    {
        if (!$periodLabel) {
            return now()->startOfMonth();
        }

        return Carbon::createFromFormat('Y-m', $periodLabel)->startOfMonth();
    }

    private function shouldGenerateForPeriod(ChargeTemplate $template, Carbon $period): bool
    {
        return match ($template->recurrence) {
            'monthly' => true,
            'quarterly' => in_array($period->month, [1, 4, 7, 10], true),
            'yearly' => $period->month === 1,
            default => false,
        };
    }

    private function dueDateFor(ChargeTemplate $template, Carbon $period): Carbon
    {
        $day = max(1, min(28, (int) ($template->due_day ?: 10)));
        return $period->copy()->day($day);
    }

    private function targetsForTemplate(ChargeTemplate $template): Collection
    {
        $baseAmount = (float) ($template->base_amount ?? 0);
        $buildingName = $template->immeuble?->nom ?: 'Immeuble';

        if ($template->allocation_mode !== 'by_lot') {
            return collect([[
                'lot_id' => null,
                'user_id' => null,
                'amount' => $baseAmount,
                'label' => $template->title . ' - ' . $buildingName,
            ]]);
        }

        $lots = Lot::query()
            ->with(['proprietaire', 'locations.locataire.user'])
            ->where('id_immeuble', $template->immeuble_id)
            ->orderBy('numero_lot')
            ->get();

        return $lots->map(function (Lot $lot) use ($template, $baseAmount) {
            $user = $this->billingAccessService->resolvePayerForLot($lot, $template->payer_type);

            return [
                'lot_id' => $lot->id_lot,
                'user_id' => $user?->id,
                'amount' => $baseAmount,
                'label' => $template->title . ' - Lot ' . $lot->numero_lot,
            ];
        });
    }
}
