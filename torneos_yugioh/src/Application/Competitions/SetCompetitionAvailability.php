<?php
declare(strict_types=1);
namespace StationX\Yugioh\Application\Competitions;
use InvalidArgumentException;
use StationX\Yugioh\Application\Shared\TransactionBoundary;
use StationX\Yugioh\Domain\Competitions\CompetitionAvailability;
final readonly class SetCompetitionAvailability
{
    public function __construct(
        private CompetitionAvailabilityStore $store,
        private TransactionBoundary $transaction,
    ) {}
    public function execute(int $seasonId, int $competitionId, bool $enabled, bool $expected): void
    {
        $this->transaction->run(function () use (
            $seasonId,
            $competitionId,
            $enabled,
            $expected,
        ): void {
            $row = $this->store->lock($seasonId, $competitionId);
            if (!$row) {
                throw new InvalidArgumentException(
                    'El evento no existe en la temporada seleccionada.',
                );
            }
            $before = CompetitionAvailability::enabled($row);
            if ($before !== $expected) {
                throw new InvalidArgumentException(
                    'La activación del evento cambió. Recarga antes de continuar.',
                );
            }
            if ($before === $enabled) {
                return;
            }
            $this->store->save($competitionId, $enabled);
            $this->store->audit($competitionId, $before, $enabled);
        });
    }
}
