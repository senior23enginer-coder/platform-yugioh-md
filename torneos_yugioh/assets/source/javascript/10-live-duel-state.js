/**
 * live-duel-state: ordered adapter fragment of the existing browser application.
 * Shared legacy closure: dependencies and initialization order are declared in manifest.json.
 * Pure new business logic belongs in assets/modules, not in this adapter.
 */
// @runtime-start
  function captureDuelDetails() {
    if (!resultCaptureModalNode) return [];
    return Array.from({ length: 5 }, (_, index) => {
      const n = index + 1;
      const turnChoice = parseJsonValue(resultCaptureModalNode.querySelector(`[data-result-duel-turn-choice="${n}"]`)?.value || '', {});
      const openingRoll = n === 1 ? parseJsonValue(resultCaptureModalNode.querySelector('[data-result-capture-dice-json]')?.value || '', {}) : {};
      const diceA = resultCaptureModalNode.querySelector(`[data-result-duel-dice-a="${n}"]`)?.dataset.value || '';
      const diceB = resultCaptureModalNode.querySelector(`[data-result-duel-dice-b="${n}"]`)?.dataset.value || '';
      const duelState = duelTimerState.get(n) || {};
      let lpState = {};
      try { lpState = JSON.parse(localStorage.getItem(resultLpStorageKey(n)) || '{}'); } catch (error) { lpState = {}; }
      return {
        duel: n,
        winner: resultCaptureModalNode.querySelector(`[data-result-capture-duel="${n}"]`)?.value || '',
        defeat_method: resultCaptureModalNode.querySelector(`[data-result-capture-method="${n}"]`)?.value || '',
        lp_a: resultCaptureModalNode.querySelector(`[data-result-capture-lp-a="${n}"]`)?.value || '',
        lp_b: resultCaptureModalNode.querySelector(`[data-result-capture-lp-b="${n}"]`)?.value || '',
        lp_start_a: Number(lpState.start_a || 8000),
        lp_start_b: Number(lpState.start_b || 8000),
        lp_history: Array.isArray(lpState.history) ? lpState.history : [],
        deck_a_id: Number(resultCaptureModalNode.querySelector(`[data-result-capture-deck-a="${n}"]`)?.value || 0),
        deck_b_id: Number(resultCaptureModalNode.querySelector(`[data-result-capture-deck-b="${n}"]`)?.value || 0),
        player_a_id: Number(resultCaptureModalNode.querySelector(`[data-result-capture-player-a="${n}"]`)?.value || 0),
        player_b_id: Number(resultCaptureModalNode.querySelector(`[data-result-capture-player-b="${n}"]`)?.value || 0),
        turn_count: Number(resultCaptureModalNode.querySelector(`[data-result-capture-turns="${n}"]`)?.value || 0),
        brick_a: Boolean(resultCaptureModalNode.querySelector(`[data-result-capture-brick-a="${n}"]`)?.checked),
        brick_b: Boolean(resultCaptureModalNode.querySelector(`[data-result-capture-brick-b="${n}"]`)?.checked),
        duration_seconds: duelTimerElapsed(Object.keys(duelState).length ? duelState : { baseElapsed: Number(resultCaptureModalNode.querySelector(`[data-result-capture-duration="${n}"]`)?.value || 0) }),
        timer_running: Boolean(duelState.running),
        timer_started_at: duelState.startedAt || null,
        timer_updated_at: duelState.updatedAt || Date.now(),
        duel_started: Boolean(duelState.duelStarted),
        duel_started_at: duelState.duelStartedAt || null,
        data_origin: resultCaptureModalNode.querySelector(`[data-result-capture-origin="${n}"]`)?.value || (duelState.duelStarted ? 'captured' : ''),
        timer_mode: duelState.timerMode || '',
        turn_history: Array.isArray(duelState.turnHistory) ? duelState.turnHistory : [],
        notes: resultCaptureModalNode.querySelector(`[data-result-capture-duel-note="${n}"]`)?.value || '',
        dice_a: diceA,
        dice_b: diceB,
        dice_winner: turnChoice.dice_winner || openingRoll.winner || turnChoice.chosen_by || '',
        turn_chosen_by: turnChoice.chosen_by || '',
        turn_decision: turnChoice.choice || '',
        starts_player: turnChoice.starts || '',
        manual_correction_at_ms: Number((parseJsonValue(selectedCaptureMatch()?.duel_details||'[]',[]).find(d=>Number(d.duel)===n)||{}).manual_correction_at_ms||0),
        turn_reason: turnChoice.reason || '',
        surrendered_by: duelState.surrenderedBy || '',
        surrendered_at: duelState.surrenderedAt || ''
      };
    });
  }

  const duelTimerState = new Map();

  function currentLiveDuelNumber() {
    const match = selectedCaptureMatch();
    const persistedCount = Array.isArray(match?.duels) ? match.duels.filter((value) => ['A', 'B', 'E'].includes(String(value || ''))).length : 0;
    return Math.max(1, Math.min(5, persistedCount + 1));
  }

  function liveDuelUrl() {
    return `./?api=duel_session&match_id=${encodeURIComponent(activeResultCaptureMatchId || '')}`;
  }

  function setLiveDuelStatus(message, mode = '') {
    const status = resultCaptureModalNode?.querySelector('[data-result-live-sync]');
    if (!status) return;
    status.textContent = message;
    status.dataset.state = mode;
  }

  function judgeLiveDuelPayload() {
    const duel = currentLiveDuelNumber();
    const detail = captureDuelDetails().find((item) => Number(item.duel) === duel) || {};
    const runtime = duelTimerState.get(duel) || {};
    const starts = inferStartsPlayer(detail.starts_player, detail.turn_history);
    const turns = Math.max(0, Number(detail.turn_count || 0));
    const activeSide = starts ? (turns % 2 === 0 ? starts : oppositePlayer(starts)) : '';
    return {
      duel_number: duel,
      correction_at_ms: Math.max(0, ...parseJsonValue(selectedCaptureMatch()?.duel_details || '[]', []).map(d => Number(d.manual_correction_at_ms || 0))),
      status: runtime.duelStarted ? (runtime.timerMode === 'countdown' && !runtime.running ? 'paused' : 'running') : (starts ? 'ready' : 'setup'),
      starts_player: starts,
      active_side: activeSide,
      turn_count: turns,
      turn_history: Array.isArray(detail.turn_history) ? detail.turn_history : [],
      lp_a: detail.lp_a === '' ? 8000 : Number(detail.lp_a || 0),
      lp_b: detail.lp_b === '' ? 8000 : Number(detail.lp_b || 0),
      lp_start_a: Number(detail.lp_start_a || 8000),
      lp_start_b: Number(detail.lp_start_b || 8000),
      lp_history: Array.isArray(detail.lp_history) ? detail.lp_history : [],
      timer_mode: runtime.timerMode || '',
      timer_running: Boolean(runtime.running),
      timer_started_at: Number(runtime.startedAt || 0),
      elapsed_seconds: runtime.running ? Math.max(0, Number(runtime.baseElapsed || 0)) : duelTimerElapsed(runtime),
      dice_a: Number(detail.dice_a || 0),
      dice_b: Number(detail.dice_b || 0),
      dice_winner: detail.dice_winner || detail.turn_chosen_by || '',
      turn_decision: detail.turn_decision || '',
      surrendered_by: runtime.surrenderedBy || '',
      surrendered_at: runtime.surrenderedAt || ''
    };
  }

  /** Rehydrate every form field used by the native POST, not just the visible turn. */
  function restoreLiveDuelOpening(state, duel, starts) {
    const winner = ['A', 'B'].includes(state.dice_winner) ? state.dice_winner : '';
    const choice = normalizeTurnChoice(state.turn_decision || '');
    const chosenBy = choice ? winner : '';
    const turnChoiceNode = resultCaptureModalNode.querySelector(`[data-result-duel-turn-choice="${duel}"]`);
    const existing = parseJsonValue(turnChoiceNode?.value || '', {});
    if (turnChoiceNode) turnChoiceNode.value = JSON.stringify({
      ...existing, dice_winner: winner, chosen_by: chosenBy,
      choice, starts, reason: duel === 1 ? 'dice' : (existing.reason || 'previous_duel_loss')
    });
    ['a', 'b'].forEach(side => {
      const value = Number(state[`dice_${side}`] || 0);
      const node = resultCaptureModalNode.querySelector(`[data-result-duel-dice-${side}="${duel}"]`);
      if (node) { node.dataset.value = value ? String(value) : ''; node.textContent = value ? String(value) : '-'; }
    });
    if (duel !== 1) return;
    const a = Number(state.dice_a || 0), b = Number(state.dice_b || 0);
    const hasRoll = a >= 1 && a <= 6 && b >= 1 && b <= 6 && Boolean(winner);
    const diceInput = resultCaptureModalNode.querySelector('[data-result-capture-dice-json]');
    const oldRoll = parseJsonValue(diceInput?.value || '', {});
    const roll = hasRoll ? {...oldRoll, a, b, winner, chosen_by: chosenBy, choice, starts} : null;
    if (diceInput) diceInput.value = roll ? JSON.stringify(roll) : '';
    const text = chosenBy && choice && starts ? turnText(chosenBy, choice, starts) : '';
    const turnInput = resultCaptureModalNode.querySelector('[data-result-capture-turn-choice]');
    if (turnInput) turnInput.value = text;
    const summary = resultCaptureModalNode.querySelector('[data-result-capture-dice-summary]');
    if (summary) summary.textContent = hasRoll ? `A saco ${a}, B saco ${b}. ${text || `Gano ${winner}. Falta elegir primero o segundo.`}` : 'Sin lanzamiento registrado.';
    const panel = resultCaptureModalNode.querySelector('[data-result-turn-choice-panel]');
    if (panel) panel.hidden = !hasRoll || Boolean(text);
    const question = resultCaptureModalNode.querySelector('[data-result-turn-choice-question]');
    if (question && hasRoll) question.textContent = `${winner} gano el dado. Que elige?`;
    if (hasRoll && (oldRoll.a !== a || oldRoll.b !== b)) {
      updateResultDie('[data-result-die-a]', a, false);
      updateResultDie('[data-result-die-b]', b, false);
    }
  }

  function applyLiveDuelState(state) {
    if (!state || !resultCaptureModalNode) return;
    const loadedCorrection=Math.max(0,...parseJsonValue(selectedCaptureMatch()?.duel_details||'[]',[]).map(d=>Number(d.manual_correction_at_ms||0)));
    if(Number(state.correction_at_ms||0)>loadedCorrection){localStorage.setItem('dml_result_capture_match_id',String(activeResultCaptureMatchId));location.reload();return;}
    const duel = Number(state.duel_number || 0);
    if (!duel || duel !== currentLiveDuelNumber()) return;
    applyingLiveDuelState = true;
    try {
      const lpA = resultCaptureModalNode.querySelector(`[data-result-capture-lp-a="${duel}"]`);
      const lpB = resultCaptureModalNode.querySelector(`[data-result-capture-lp-b="${duel}"]`);
      const localTurnInput = resultCaptureModalNode.querySelector(`[data-result-capture-turns="${duel}"]`);
      const localLpA = lpA?.value === '' ? 8000 : Number(lpA?.value || 0);
      const localLpB = lpB?.value === '' ? 8000 : Number(lpB?.value || 0);
      const localTurnCount = Math.max(0, Number(localTurnInput?.value || 0));
      const remoteChanged = Number(state.turn_count || 0) > localTurnCount
        || Number(state.lp_a ?? 8000) !== localLpA
        || Number(state.lp_b ?? 8000) !== localLpB;
      if (lpA) lpA.value = String(Math.max(0, Number(state.lp_a ?? 8000)));
      if (lpB) lpB.value = String(Math.max(0, Number(state.lp_b ?? 8000)));
      const runtime = duelTimerState.get(duel) || {};
      const localHistory = Array.isArray(runtime.turnHistory) ? runtime.turnHistory : [];
      const remoteHistory = Array.isArray(state.turn_history) ? state.turn_history : [];
      if (remoteHistory.length >= localHistory.length) runtime.turnHistory = remoteHistory;
      const recoveredStarts = inferStartsPlayer(state.starts_player, remoteHistory);
      restoreLiveDuelOpening(state, duel, recoveredStarts);
      runtime.turnBaseline = Math.max(Number(runtime.turnBaseline || 0), Number(state.turn_count || 0) - remoteHistory.length);
      runtime.baseElapsed = Math.max(Number(runtime.baseElapsed || 0), Number(state.elapsed_seconds || 0));
      runtime.running = Boolean(state.timer_running);
      runtime.startedAt = Number(state.timer_started_at || 0) || null;
      runtime.timerMode = state.timer_mode || runtime.timerMode || '';
      if (runtime.timerMode !== 'countdown') { runtime.running = false; runtime.startedAt = null; }
      runtime.surrenderedBy = ['A', 'B'].includes(String(state.surrendered_by || '')) ? String(state.surrendered_by) : '';
      runtime.surrenderedAt = state.surrendered_at || runtime.surrenderedAt || '';
      const remoteStarted = ['running', 'paused', 'completed'].includes(String(state.status || ''));
      runtime.duelStarted = remoteStarted;
      const origin = resultCaptureModalNode.querySelector(`[data-result-capture-origin="${duel}"]`);
      if (origin && remoteStarted) origin.value = 'captured';
      if (!runtime.duelStarted) {
        runtime.running = false;
        runtime.startedAt = null;
        runtime.timerMode = '';
        runtime.duelStartedAt = null;
      }
      duelTimerState.set(duel, runtime);
      if (runtime.surrenderedBy) {
        const winner = runtime.surrenderedBy === 'A' ? 'B' : 'A';
        const winnerControl = resultCaptureModalNode.querySelector(`[data-result-capture-duel="${duel}"]`);
        const methodControl = resultCaptureModalNode.querySelector(`[data-result-capture-method="${duel}"]`);
        if (winnerControl) winnerControl.value = winner;
        if (methodControl) methodControl.value = 'surrender';
        runtime.running = false;
        runtime.startedAt = null;
      }
      persistDuelTimer(duel, true);
      if (localTurnInput) localTurnInput.value = String(Math.max(Number(localTurnInput.value || 0), Number(state.turn_count || 0)));
      localStorage.setItem(resultLpStorageKey(duel), JSON.stringify({
        a: Number(state.lp_a ?? 8000), b: Number(state.lp_b ?? 8000),
        start_a: Number(state.lp_start_a || 8000), start_b: Number(state.lp_start_b || 8000),
        history: Array.isArray(state.lp_history) ? state.lp_history : [], running: false
      }));
      if (remoteChanged) setResultSaveState('pending');
      syncResultCaptureSummary();
    } finally {
      applyingLiveDuelState = false;
    }
  }

  // Immutable checkpoints survive modal closure and are acknowledged in action order.
  const liveDuelCheckpoints = [];
  const liveDuelRevisions = new Map();
  let liveDuelWritePromise = null;
  let liveDuelReadPromise = null;
  let liveDuelEditGeneration = 0;
  let liveDuelConflict = false;

  async function requestLiveDuel(operation = '', payload = {}, matchId = activeResultCaptureMatchId) {
    if (!matchId) return null;
    const requestedMatchId = String(matchId);
    const revision = liveDuelRevisions.get(requestedMatchId) || 0;
    const { response, data } = await window.StationXBrowserTransport.liveDuel({
      fetchResponse: fetch,
      createFormData: () => new FormData(),
      getUrl: () => `./?api=duel_session&match_id=${encodeURIComponent(requestedMatchId)}`,
      matchId: requestedMatchId,
      revision,
      operation,
      payload
    });
    // Native POST errors predate the read_only flag. Probe the existing GET
    // contract to distinguish a disabled event from an ordinary validation error.
    if (operation && response.status === 422 && !data.read_only) {
      const probe = await window.StationXBrowserTransport.liveDuel({
        fetchResponse: fetch, createFormData: () => new FormData(),
        getUrl: () => `./?api=duel_session&match_id=${encodeURIComponent(requestedMatchId)}`,
        matchId: requestedMatchId, revision, operation: '', payload: {}
      });
      if (probe.data.read_only) Object.assign(data, {read_only: true, message: probe.data.message});
    }
    if (data.read_only) {
      const match = allMatchList().find(m => String(m.id) === requestedMatchId);
      if (match) { match.competition_can_execute = false; match.competition_blocked_reason = data.message; }
      if (String(activeResultCaptureMatchId) === requestedMatchId) {
        closeResultLpCalculator();
        syncResultCaptureSummary();
      }
      liveDuelConflict = true;
      throw new Error(data.message || 'Evento desactivado.');
    }
    if (response.status === 409) {
      // Never replace an unsaved action with the conflicting server snapshot.
      liveDuelConflict = true;
      throw new Error('El duelo cambió en otra pantalla. Recarga para revisar el estado guardado.');
    }
    if (!response.ok || !data.ok) throw new Error(data.message || 'No se pudo guardar el duelo.');
    const savedRevision = Math.max(revision, Number(data.revision || 0));
    liveDuelRevisions.set(requestedMatchId, savedRevision);
    if (String(activeResultCaptureMatchId) === requestedMatchId) liveDuelRevision = savedRevision;
    return data;
  }

  function flushJudgeLiveSync() {
    if (liveDuelWritePromise) return liveDuelWritePromise;
    if (liveDuelConflict) return Promise.resolve(false);
    if (!liveDuelCheckpoints.length) return Promise.resolve(true);
    liveDuelWritePromise = (async () => {
      try {
        // A read already in flight must finish before selecting a write revision.
        if (liveDuelReadPromise) await liveDuelReadPromise;
        while (liveDuelCheckpoints.length) {
          const checkpoint = liveDuelCheckpoints[0];
          const saved = await requestLiveDuel('sync', checkpoint.payload, checkpoint.matchId);
          liveDuelCheckpoints.shift();
          if (String(activeResultCaptureMatchId) === checkpoint.matchId && !liveDuelCheckpoints.length) {
            if (saved?.state) applyLiveDuelState(saved.state);
            setLiveDuelStatus(`Guardado en base de datos · v${saved.revision}`, 'online');
          }
        }
        return true;
      } catch (error) {
        setLiveDuelStatus(`Pendiente de guardar: ${error.message}`, 'error');
        return false;
      } finally {
        liveDuelWritePromise = null;
      }
    })();
    return liveDuelWritePromise;
  }

  async function syncJudgeLiveDuel(force = false) {
    if (force) return scheduleJudgeLiveSync();
    if (liveDuelCheckpoints.length) return flushJudgeLiveSync();
    if (!activeResultCaptureMatchId || applyingLiveDuelState || liveDuelReadPromise || liveDuelWritePromise || liveDuelConflict) return;
    const matchId = String(activeResultCaptureMatchId);
    const generation = liveDuelEditGeneration;
    liveDuelReadPromise = (async () => {
      try {
        const current = await requestLiveDuel('', {}, matchId);
        // A delayed poll cannot roll back a newly clicked turn, dice or LP action.
        if (matchId !== String(activeResultCaptureMatchId) || generation !== liveDuelEditGeneration) return;
        if (current?.state) applyLiveDuelState(current.state);
        setLiveDuelStatus(`Sincronizado · v${liveDuelRevision}`, 'online');
      } catch (error) {
        setLiveDuelStatus(error.message, 'error');
      }
    })();
    try { await liveDuelReadPromise; } finally { liveDuelReadPromise = null; }
  }

  function scheduleJudgeLiveSync() {
    if (applyingLiveDuelState || !activeResultCaptureMatchId) return Promise.resolve(false);
    liveDuelEditGeneration++;
    liveDuelCheckpoints.push({
      matchId: String(activeResultCaptureMatchId),
      payload: JSON.parse(JSON.stringify(judgeLiveDuelPayload()))
    });
    setLiveDuelStatus('Guardando en base de datos…', 'saving');
    return flushJudgeLiveSync();
  }

  window.addEventListener('online', () => { if (liveDuelCheckpoints.length) void flushJudgeLiveSync(); });
  window.addEventListener('beforeunload', (event) => {
    if (!liveDuelCheckpoints.length) return;
    event.preventDefault();
    event.returnValue = '';
  });
