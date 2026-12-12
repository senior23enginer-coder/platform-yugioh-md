<?php
declare(strict_types=1);
namespace StationX\Yugioh\Application\Competitions;

interface ScopedCompetitionAvailabilityStore extends CompetitionAvailabilityStore
{
    /** Lock the league's divisions in ascending ID order after locking its event. */
    public function lockDivisions(int $seasonId, int $competitionId): array;
    public function saveDivision(int $divisionId, bool $enabled): void;
    public function auditDivision(
        int $divisionId,
        int $competitionId,
        bool $before,
        bool $after,
    ): void;
}
