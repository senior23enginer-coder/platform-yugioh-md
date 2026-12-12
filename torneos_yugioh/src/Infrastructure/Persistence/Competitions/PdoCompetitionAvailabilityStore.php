<?php
declare(strict_types=1);
namespace StationX\Yugioh\Infrastructure\Persistence\Competitions;
use PDO;
use StationX\Yugioh\Application\Competitions\CompetitionAvailabilityStore;
final readonly class PdoCompetitionAvailabilityStore implements CompetitionAvailabilityStore
{
    public function __construct(private PDO $pdo) {}
    public function lock(int $seasonId, int $competitionId): ?array
    {
        $q = $this->pdo->prepare(
            'SELECT * FROM sx_ygo_competitions WHERE id=? AND season_id=? AND active=1' .
                ($this->pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql' ? ' FOR UPDATE' : ''),
        );
        $q->execute([$competitionId, $seasonId]);
        return $q->fetch(PDO::FETCH_ASSOC) ?: null;
    }
    public function save(int $competitionId, bool $enabled): void
    {
        $this->pdo
            ->prepare('UPDATE sx_ygo_competitions SET execution_enabled=? WHERE id=?')
            ->execute([(int) $enabled, $competitionId]);
    }
    public function audit(int $competitionId, bool $before, bool $after): void
    {
        $this->pdo
            ->prepare(
                'INSERT INTO sx_ygo_audit_log(entity_type,entity_id,action,payload) VALUES(?,?,?,?)',
            )
            ->execute([
                'competition',
                $competitionId,
                'competition_availability_changed',
                json_encode(['before' => $before, 'after' => $after], JSON_THROW_ON_ERROR),
            ]);
    }
}
