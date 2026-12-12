<?php
declare(strict_types=1);
namespace StationX\Yugioh\Application\Competitions;

use InvalidArgumentException;
use StationX\Yugioh\Application\Shared\TransactionBoundary;
use StationX\Yugioh\Domain\Competitions\CompetitionAvailability;

/** Atomic availability changes; schedules, sporting lifecycle and results are untouched. */
final readonly class SetScopedCompetitionAvailability
{
    public function __construct(
        private ScopedCompetitionAvailabilityStore $store,
        private TransactionBoundary $transaction,
    ) {}

    public function execute(
        int $seasonId,
        int $competitionId,
        bool $enabled,
        bool $expected,
        string $scope,
        array $selectedIds,
        array $expectedDivisions,
    ): void {
        $this->transaction->run(function () use (
            $seasonId,
            $competitionId,
            $enabled,
            $expected,
            $scope,
            $selectedIds,
            $expectedDivisions,
        ): void {
            $event = $this->store->lock($seasonId, $competitionId);
            if (!$event || !in_array($scope, ['event', 'divisions'], true)) {
                throw new InvalidArgumentException(
                    'El evento o el alcance seleccionado no es válido.',
                );
            }
            $before = CompetitionAvailability::enabled($event);
            $divisions = $this->store->lockDivisions($seasonId, $competitionId);
            $actual = [];
            foreach ($divisions as $division) {
                $actual[(int) $division['id']] = (int) CompetitionAvailability::enabled($division);
            }
            ksort($actual);
            ksort($expectedDivisions);
            if ($before !== $expected || $actual !== $expectedDivisions) {
                throw new InvalidArgumentException(
                    'La activación o las divisiones cambiaron. Recarga antes de guardar.',
                );
            }
            $ids = array_values(array_unique(array_map('intval', $selectedIds)));
            if (
                $scope === 'divisions' &&
                (($event['type'] ?? '') !== 'league' ||
                    !$ids ||
                    array_diff($ids, array_keys($actual)))
            ) {
                throw new InvalidArgumentException(
                    'Selecciona divisiones que pertenezcan a esta liga.',
                );
            }
            // Reopening only selected divisions must not reopen siblings hidden by
            // an older event-wide disable, where their individual flag was still on.
            $eventAfter = $scope === 'event' ? $enabled : $before || $enabled;
            $anyDivisionEnabled = false;
            foreach ($actual as $id => $value) {
                $after =
                    $scope === 'event'
                        ? $enabled
                        : (in_array($id, $ids, true)
                            ? $enabled
                            : $before && (bool) $value);
                $anyDivisionEnabled = $anyDivisionEnabled || $after;
                if ((bool) $value === $after) {
                    continue;
                }
                $this->store->saveDivision($id, $after);
                $this->store->auditDivision($id, $competitionId, (bool) $value, $after);
            }
            if ($actual && !$anyDivisionEnabled) {
                $eventAfter = false;
            }
            if ($before !== $eventAfter) {
                $this->store->save($competitionId, $eventAfter);
                $this->store->audit($competitionId, $before, $eventAfter);
            }
        });
    }
}
