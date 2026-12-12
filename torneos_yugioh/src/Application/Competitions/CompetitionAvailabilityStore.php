<?php
declare(strict_types=1);
namespace StationX\Yugioh\Application\Competitions;
interface CompetitionAvailabilityStore
{
    public function lock(int $seasonId, int $competitionId): ?array;
    public function save(int $competitionId, bool $enabled): void;
    public function audit(int $competitionId, bool $before, bool $after): void;
}
