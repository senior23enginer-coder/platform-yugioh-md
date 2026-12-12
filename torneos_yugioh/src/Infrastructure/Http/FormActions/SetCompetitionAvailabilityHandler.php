<?php
declare(strict_types=1);
namespace StationX\Yugioh\Infrastructure\Http\FormActions;
use PDO;
use InvalidArgumentException;
use StationX\Yugioh\Application\Competitions\SetCompetitionAvailability;
use StationX\Yugioh\Application\Competitions\SetScopedCompetitionAvailability;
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
            $store = new PdoCompetitionAvailabilityStore($pdo);
            $transaction = new PdoTransactionBoundary($pdo);
            if (isset($post['availability_scope'])) {
                $snapshot = json_decode((string) ($post['expected_divisions'] ?? ''), true);
                if (!is_array($snapshot) || !is_array($post['division_ids'] ?? [])) {
                    throw new InvalidArgumentException('La selección de divisiones no es válida.');
                }
                $expectedDivisions = [];
                foreach ($post['division_ids'] ?? [] as $id) {
                    if (!is_scalar($id) || !ctype_digit((string) $id) || (int) $id <= 0) {
                        throw new InvalidArgumentException(
                            'La división seleccionada no es válida.',
                        );
                    }
                }
                foreach ($snapshot as $id => $value) {
                    if (
                        !ctype_digit((string) $id) ||
                        (int) $id <= 0 ||
                        !in_array($value, [0, 1], true)
                    ) {
                        throw new InvalidArgumentException(
                            'El estado de las divisiones no es válido.',
                        );
                    }
                    $expectedDivisions[(int) $id] = $value;
                }
                (new SetScopedCompetitionAvailability($store, $transaction))->execute(
                    \ygo_current_season_id($pdo),
                    (int) ($post['competition_id'] ?? 0),
                    (string) $post['execution_enabled'] === '1',
                    (string) $post['expected_enabled'] === '1',
                    (string) $post['availability_scope'],
                    $post['division_ids'] ?? [],
                    $expectedDivisions,
                );
            } else {
                (new SetCompetitionAvailability(
                    new PdoCompetitionAvailabilityStore($pdo),
                    new PdoTransactionBoundary($pdo),
                ))->execute(
                    \ygo_current_season_id($pdo),
                    (int) ($post['competition_id'] ?? 0),
                    (string) $post['execution_enabled'] === '1',
                    (string) $post['expected_enabled'] === '1',
                );
            }
            return 'evento_configurado_' . (int) $post['competition_id'];
        } catch (InvalidArgumentException $error) {
            $_SESSION['ygo_season_error'] = $error->getMessage();
            return 'evento_temporada_bloqueada';
        }
    }
}
