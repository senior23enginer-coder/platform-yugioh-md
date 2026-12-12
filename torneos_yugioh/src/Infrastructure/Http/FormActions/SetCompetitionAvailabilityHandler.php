<?php
declare(strict_types=1);
namespace StationX\Yugioh\Infrastructure\Http\FormActions;
use PDO;
use InvalidArgumentException;
use StationX\Yugioh\Application\Competitions\SetCompetitionAvailability;
use StationX\Yugioh\Infrastructure\Persistence\Competitions\PdoCompetitionAvailabilityStore;
use StationX\Yugioh\Infrastructure\Transactions\PdoTransactionBoundary;
final class SetCompetitionAvailabilityHandler extends NativeFormHandler
{
    protected function perform(PDO $pdo, string $action, array $post, array $files): ?string
    {
        try {
            foreach (['execution_enabled', 'expected_enabled'] as $field) {
                if (!in_array((string) ($post[$field] ?? ''), ['0', '1'], true)) {
                    throw new InvalidArgumentException('La activación del evento no es válida.');
                }
            }
            (new SetCompetitionAvailability(
                new PdoCompetitionAvailabilityStore($pdo),
                new PdoTransactionBoundary($pdo),
            ))->execute(
                \ygo_current_season_id($pdo),
                (int) ($post['competition_id'] ?? 0),
                (string) $post['execution_enabled'] === '1',
                (string) $post['expected_enabled'] === '1',
            );
            return 'evento_configurado_' . (int) $post['competition_id'];
        } catch (InvalidArgumentException $error) {
            $_SESSION['ygo_season_error'] = $error->getMessage();
            return 'evento_temporada_bloqueada';
        }
    }
}
