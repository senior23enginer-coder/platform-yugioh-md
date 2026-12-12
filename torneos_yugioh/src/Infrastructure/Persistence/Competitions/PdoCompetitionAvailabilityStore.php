<?php
declare(strict_types=1);
namespace StationX\Yugioh\Infrastructure\Persistence\Competitions;
use PDO;
use StationX\Yugioh\Application\Competitions\ScopedCompetitionAvailabilityStore;
final readonly class PdoCompetitionAvailabilityStore implements ScopedCompetitionAvailabilityStore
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
    public function lockDivisions(int $seasonId, int $competitionId): array
    {
        $q = $this->pdo->prepare(
            'SELECT * FROM sx_ygo_divisions WHERE season_id=? AND league_competition_id=? AND active=1 ORDER BY id' .
                ($this->pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql' ? ' FOR UPDATE' : ''),
        );
        $q->execute([$seasonId, $competitionId]);
        return $q->fetchAll(PDO::FETCH_ASSOC);
    }
    public function saveDivision(int $divisionId, bool $enabled): void
    {
        $this->pdo
            ->prepare('UPDATE sx_ygo_divisions SET execution_enabled=? WHERE id=?')
            ->execute([(int) $enabled, $divisionId]);
    }
    public function auditDivision(
        int $divisionId,
        int $competitionId,
        bool $before,
        bool $after,
    ): void {
        $this->pdo
            ->prepare(
                'INSERT INTO sx_ygo_audit_log(entity_type,entity_id,action,payload) VALUES(?,?,?,?)',
            )
            ->execute([
                'division',
                $divisionId,
                'division_availability_changed',
                json_encode(
                    ['competition_id' => $competitionId, 'before' => $before, 'after' => $after],
                    JSON_THROW_ON_ERROR,
                ),
            ]);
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
