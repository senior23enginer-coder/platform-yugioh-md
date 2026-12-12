<?php
declare(strict_types=1);
namespace StationX\Yugioh\Infrastructure\Persistence\Competitions;
use PDO;
use InvalidArgumentException;
use StationX\Yugioh\Domain\Competitions\CompetitionAvailability;
/** Used inside native write transactions so disabling and play cannot race. */
final readonly class CompetitionAvailabilityGuard
{
    public function __construct(private PDO $pdo) {}
    public function event(int $competitionId, bool $lock = true): void
    {
        if ($competitionId <= 0) {
            return;
        }
        $q = $this->pdo->prepare(
            'SELECT * FROM sx_ygo_competitions WHERE id=?' .
                ($lock && $this->pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql'
                    ? ' FOR UPDATE'
                    : ''),
        );
        $q->execute([$competitionId]);
        $row = $q->fetch(PDO::FETCH_ASSOC);
        if (!$row || !CompetitionAvailability::enabled($row)) {
            throw new InvalidArgumentException(
                'Evento desactivado: no se pueden jugar ni guardar sus combates o duelos.',
                403,
            );
        }
    }
    public function match(int $matchId, bool $lock = true): void
    {
        $q = $this->pdo->prepare('SELECT * FROM sx_ygo_matches WHERE id=?');
        $q->execute([$matchId]);
        $match = $q->fetch(PDO::FETCH_ASSOC) ?: [];
        $competitionId = (int) ($match['competition_id'] ?? 0);
        $this->event($competitionId, $lock);
        if ($competitionId <= 0 || (int) ($match['division_id'] ?? 0) <= 0) {
            return;
        }
        $q = $this->pdo->prepare(
            'SELECT d.* FROM sx_ygo_divisions d JOIN sx_ygo_competitions c ON c.id=d.league_competition_id WHERE d.id=? AND c.id=? AND c.type=\'league\'' .
                ($lock && $this->pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql'
                    ? ' FOR UPDATE'
                    : ''),
        );
        $q->execute([(int) $match['division_id'], $competitionId]);
        $division = $q->fetch(PDO::FETCH_ASSOC);
        if ($division && !CompetitionAvailability::enabled($division)) {
            throw new InvalidArgumentException(
                'División desactivada: no se pueden jugar ni guardar sus combates o duelos.',
                403,
            );
        }
    }
}
