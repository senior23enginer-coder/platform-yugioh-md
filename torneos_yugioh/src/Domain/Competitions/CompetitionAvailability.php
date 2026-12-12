<?php
declare(strict_types=1);
namespace StationX\Yugioh\Domain\Competitions;
/** Availability is independent from the event's sporting lifecycle and archive flag. */
final class CompetitionAvailability
{
    public static function enabled(array $competition): bool
    {
        return (int) ($competition['execution_enabled'] ?? 1) === 1;
    }
}
