'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../assets/source/javascript/01-bootstrap.js'), 'utf8');
const start = source.indexOf('  function routeTo(route, navigationMode =');
const end = source.indexOf('\n  function setEventFichaUrl(', start);
assert(start !== -1 && end > start, 'History-aware router must be present');
const code = source.slice(start, end);
assert(source.includes("window.addEventListener('popstate', restoreBrowserRoute)"));
assert(source.includes("window.addEventListener('hashchange', restoreBrowserRoute)"));
const entry = 'https://stationxtulua.com/yugioh/?event_id=21#dashboard';
let current = new URL(entry);
const stack = [entry], changes = [], events = [];
let position = 0;
const history = {
  state: { persisted: true },
  pushState(state, title, url) {
    stack.splice(position + 1);
    stack.push(new URL(url, current).href);
    position++;
    current = new URL(stack[position]);
    changes.push('push');
  },
  replaceState(state, title, url) {
    stack[position] = new URL(url, current).href;
    current = new URL(stack[position]);
    changes.push('replace');
  }
};
const buttons = ['dashboard','deck','estadisticas'].map(route => ({
  dataset: { route },
  classList: { toggle() {} },
  closest() { return null; }
}));
const screens = buttons.map(button => ({ dataset: { screen: button.dataset.route }, hidden: false }));
const store = {};
const ctx = {
  URL,
  screens, routeButtons: buttons, history,
  location: { get hash() { return current.hash; } },
  window: {
    get location() { return { href: current.href }; },
    scrollTo() {},
    dispatchEvent(e) { events.push(e.detail.target); },
    YgoStatisticsWorkspace: { open() {} }
  },
  document: { body: { classList: { remove() {} } } },
  localStorage: { setItem(k,v) { store[k] = v; } },
  CustomEvent: class { constructor(type, options) { this.detail = options.detail; } },
  activeEventTypeShortcut: ''
};
vm.createContext(ctx);
vm.runInContext(code + '\nthis.navigate = routeTo;', ctx);
ctx.navigate('deck');
assert.equal(current.hash, '#deck');
assert.equal(position, 1);
assert.equal(changes.at(-1), 'push');
assert.equal(current.search, '?event_id=21', 'Entity query parameters must survive');
ctx.navigate('estadisticas');
assert.equal(position, 2);
position--; current = new URL(stack[position]);
ctx.navigate(current.hash.slice(1), 'restore');
assert.equal(position, 1, 'Back restoration cannot push another entry');
assert.equal(screens.find(s => s.dataset.screen === 'deck').hidden, false);
position++; current = new URL(stack[position]);
ctx.navigate(current.hash.slice(1), 'restore');
assert.equal(position, 2, 'Forward restoration cannot push another entry');
assert.equal(screens.find(s => s.dataset.screen === 'estadisticas').hidden, false);
ctx.navigate('dashboard', 'replace');
assert.equal(position, 2, 'Bootstrapping must replace rather than push');
assert.equal(current.hash, '#dashboard');
ctx.navigate('dashboard');
assert.equal(position, 2, 'Selecting the current route must not duplicate history');
assert.equal(store.dml_screen, 'dashboard');
assert(events.includes('deck') && events.includes('estadisticas'));
console.log('Browser navigation: Back, Forward, direct-route and query preservation verified.');

const { create: createQueue } = require('../assets/source/javascript/shared/offline-queue.js');
let raw = null, uuid = null;
const queue = createQueue({
  key: 'queue',
  readValue: key => { assert.equal(key, 'queue'); return raw; },
  writeValue: (key, value) => { assert.equal(key, 'queue'); raw = value; },
  now: () => 123,
  random: () => 0.5,
  uuid: () => uuid
});
assert.deepEqual(queue.read(), []);
raw = 'invalid';
assert.deepEqual(queue.read(), []);
raw = '{"payload":[["match_id","4"]]}';
assert.deepEqual(queue.read(), [{id:'legacy-123',payload:[['match_id','4']]}]);
queue.write([{id:'saved',payload:[]}]);
assert.deepEqual(queue.read(), [{id:'saved',payload:[]}]);
assert.equal(queue.requestId(), 'offline-123-8');
uuid = 'uuid-from-adapter';
assert.equal(queue.requestId(), uuid);
console.log('Offline queue: invalid JSON, legacy migration, persistence and request IDs verified.');

const calendarPolicy = require('../assets/source/javascript/shared/calendar-policy.js');
const day = '2026-11-26';
assert.equal(calendarPolicy.matchTimingStatus(null, day, {}).key, 'done');
assert.equal(calendarPolicy.matchTimingStatus({estado:'FINALIZADA', competition_can_execute:false}, day, {}).key, 'done');
assert.equal(calendarPolicy.matchTimingStatus({competition_can_execute:'0'}, day, {}).key, 'competition_blocked');
assert.equal(calendarPolicy.matchTimingStatus({estado:'RUNNING', scheduled_on:'2026-11-25'}, day, {}).canCapture, true);
assert.equal(calendarPolicy.matchTimingStatus({estado:'RUNNING', scheduled_on:'2026-11-25'}, day, {allow_overdue_results:'yes'}).canCapture, true);
assert.equal(calendarPolicy.matchTimingStatus({scheduled_on:day}, day, {}).canCapture, true);
assert.equal(calendarPolicy.matchTimingStatus({scheduled_on:'2026-11-27'}, day, {}).canCapture, true);
assert.equal(calendarPolicy.matchTimingStatus({scheduled_on:'2026-11-27'}, day, {allow_early_results:'on'}).label, 'Adelantable');
assert.equal(calendarPolicy.matchTimingStatus({}, day, {}).key, 'unscheduled');
assert.equal(calendarPolicy.isPlayableDate(day, {valid_weekdays:'4'}), true);
assert.equal(calendarPolicy.isPlayableDate(day, {valid_weekdays:'1', special_days:day}), false);
assert.equal(calendarPolicy.isPlayableDate(day, {valid_weekdays:'1', special_days:day, allow_special_days:1}), true);
assert.equal(calendarPolicy.isPlayableDate('invalid', {}), false);
console.log('Calendar timing policy: priority, date permission and special weekdays verified.');

const fixturePolicy = require('../assets/source/javascript/shared/fixture-policy.js');
const originalFixture = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/browser-fixture-policy-originals.json'), 'utf8'));
const ruleData = {gameRules:[
  {id:1, scope:'general', priority_order:1},
  {id:2, scope:'all_matches', priority_order:5},
  {id:3, scope:'all_matches', priority_order:2},
  {id:4, scope:'friendly', priority_order:1},
  {id:5, scope:'match', active:0},
], competitions:[{id:7,game_rule_id:1}], divisions:{A:{decks:[[1,'A'],[2,'B'],[3,'C']]}}, allDecks:[{name:'A',team:'Team A'}]};
const fixtureMatches = [
  {a:'A',b:'B',result:{state:'FINALIZADA',winner:'A',score:'2-0'},values:['A','A']},
  {a:'B',b:'C',result:{state:'FINALIZADA',winner:'B',score:'0-3'},values:['A','B','A','B','B']},
  {a:'A',b:'C',result:{state:'FINALIZADA',winner:'E',score:'1-1'},values:['A','B']},
  {a:'C',b:'A',result:{state:'EN CURSO',winner:'',score:'0-0'},values:[]},
  {a:'missing',b:'A',result:{state:'FINALIZADA',winner:'A',score:'2-0'},values:['A','A']},
];
const allFixtureMatches = () => fixtureMatches;
const savedFixtureResult = match => match.values;
const evaluateFixture = (values, match) => match.result;
const fixtureContext = {data:ruleData,allMatches:allFixtureMatches,getSavedResult:savedFixtureResult,evaluateDuel:evaluateFixture};
vm.createContext(fixtureContext);
vm.runInContext(originalFixture.ruleSource + '\n' + originalFixture.standingSource + '\nthis.legacyRule = ruleForMatch; this.legacyStandings = computeStandings;', fixtureContext);
for (const match of [null,{}, {game_rule_id:5,competition_id:7}, {game_rule_id:4,competition_id:7}, {phase:'friendly'}, {phase:'league'}, {competition_id:7}]) {
  assert.deepEqual(fixturePolicy.ruleForMatch(match,ruleData),fixtureContext.legacyRule(match));
}
for (const division of ['A','missing']) {
  const actual = fixturePolicy.computeStandings(division,ruleData,allFixtureMatches,savedFixtureResult,evaluateFixture);
  assert.deepEqual(actual,JSON.parse(JSON.stringify(fixtureContext.legacyStandings(division))));
}
console.log('Fixture policy: native rule precedence and standings characterization verified.');

const timerPolicy = require('../assets/source/javascript/shared/duel-timer-policy.js');
assert.equal(timerPolicy.storageKey(null,2),'dml_duel_timer_v2_match_2');
assert.equal(timerPolicy.storageKey(9,1),'dml_duel_timer_v2_9_1');
assert.equal(timerPolicy.elapsed({baseElapsed:10,running:false},()=>{throw Error('clock must not be read')}),10);
assert.equal(timerPolicy.elapsed({baseElapsed:4,running:true,startedAt:1000},()=>4500),7);
assert.equal(timerPolicy.elapsed({baseElapsed:1199,running:true,startedAt:1000},()=>4000),1200);
let persistedTimer;
const timerState = {running:true,baseElapsed:4};
timerPolicy.persist(timerState,()=> 'timer',true,()=> 1234,(key,value)=>{persistedTimer=[key,JSON.parse(value)]});
assert.deepEqual(persistedTimer,['timer',{running:true,baseElapsed:4,updatedAt:1234,liveSynced:true}]);
timerPolicy.persist(null,()=>{throw Error('no key read')},false,()=>{throw Error('no clock read')},()=>{throw Error('no write')});
const lpPolicy = require('../assets/source/javascript/shared/lp-state-policy.js');
const defaultLp = {a:8000,b:8000,startA:8000,startB:8000,timer:0,turn:1,coin:'',dice:'',history:[],running:false};
const restored = lpPolicy.restore(defaultLp,()=>JSON.stringify({a:-2,b:'bad',timer:-4,turn:0,running:true,history:Array(15).fill('move')}));
assert.equal(restored.a,0); assert.equal(restored.b,8000); assert.equal(restored.timer,0);
assert.equal(restored.turn,1); assert.equal(restored.running,false); assert.equal(restored.history.length,12);
assert.deepEqual(lpPolicy.restore(defaultLp,()=>'{bad'),defaultLp);
assert.equal(lpPolicy.resultKey(5,0),'dml_result_lp_5_1');
let persistedLp;
lpPolicy.persist({...defaultLp,running:true},'lp',(key,value)=>{persistedLp=[key,JSON.parse(value)]});
assert.deepEqual(persistedLp,['lp',defaultLp]);
const transport = require('../assets/source/javascript/shared/browser-transport.js');
(async () => {
  const requests = [];
  const response = {ok:true,status:200,json:async()=>({ok:true,revision:7})};
  const fetchResponse = async (url, options)=>{requests.push([url,options]);return response;};
  const forms = [];
  const createFormData=()=>{const form=new Map();forms.push(form);return form;};
  const result = await transport.liveDuel({fetchResponse,createFormData,getUrl:()=>'/duel',matchId:9,revision:6,operation:'sync',payload:{a:1}});
  assert.equal(result.response,response); assert.deepEqual(result.data,{ok:true,revision:7});
  assert.deepEqual([...forms[0]],[['match_id',9],['actor','judge'],['operation','sync'],['revision','6'],['payload','{"a":1}']]);
  assert.equal(requests[0][1].method,'POST');
  await transport.liveDuel({fetchResponse,createFormData,getUrl:()=>'/duel',matchId:9,revision:0,operation:'',payload:{}});
  assert.equal(forms.length,1); assert.equal(requests[1][1].method,undefined);
  await transport.submitOffline(fetchResponse,'/form',new URLSearchParams({action:'save'}));
  assert.equal(requests[2][1].body,'action=save'); assert.equal(requests[2][1].redirect,'follow');
  await transport.pollLive(fetchResponse);
  assert.deepEqual(requests[3],['./?api=live',{cache:'no-store',credentials:'same-origin'}]);
  console.log('Duel timer, LP state and HTTP ports: isolated contracts verified.');
})().catch(error=>{console.error(error);process.exitCode=1;});

const calendarProjection = require('../assets/source/javascript/shared/calendar-projection.js');
const calendarOriginal = JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/browser-calendar-projection-originals.json'),'utf8'));
const calendarNorm = value => String(value || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
const calendarStatus = value => calendarNorm(value).replace(/[^a-z0-9]+/g,'_').replace(/^_+|_+$/g,'');
const calendarMatches = [
  {id:1,competition_id:7,scheduled_on:'2026-11-27',starts_at:'19:00:00',mesa:1,estado:'PENDIENTE',phase:'league',deck_a_id:10,deck_b_id:20,a:'Deck A',b:'Deck B'},
  {id:2,competition_id:7,scheduled_on:'2026-11-28',estado:'EN CURSO',phase:'league',deck_a_id:20,deck_b_id:30,a:'Deck B',b:'Deck C'},
  {id:3,competition_id:7,estado:'PENDIENTE',phase:'league',deck_a_id:30,deck_b_id:10,a:'Deck C',b:'Deck A'},
  {id:4,competition_id:8,scheduled_on:'2026-11-26',estado:'PENDIENTE',phase:'league',a:'Deck A',b:'Deck C'},
];
const calendarData = {
  competitions:[{id:7,active:1,status:'active',type:'league',event_ruleset:'tcg_advanced'},{id:8,active:1,status:'pending_event',type:'cup'},{id:9,active:0,status:'active'},{id:10,active:1,status:'draft'}],
  allDecks:[{id:10,team_id:100,name:'Deck A'},{id:20,team_id:200,name:'Deck B'},{id:30,team_id:100,name:'Deck C'}],
  fixtures:{A:[{ronda:1,matches:calendarMatches}]}, divisions:{A:{accent:'#123456'}},
  events:[{id:1,competition_id:7,event_date:'2026-11-27',title:'Evento',event_type:'league'},{id:2,competition_id:7,event_date:'2026-11-27',title:'Jornada 1',notes:'combates',event_type:'league'}],
  ffaMatches:[],
};
const calendarContext = {
  data:calendarData, normalize:calendarNorm, normalizeStatusKey:calendarStatus,
  allMatchList:()=>calendarMatches, alertableMatchList:()=>calendarMatches,
  serverToday:'2026-11-27', addDays:()=> '2026-11-28', isPlayableDate:date=>date!=='2026-11-26',
  styleForEvent:(type,accent)=>({label:type,accent:accent||'#123456'}),
  fixtureRoundsFor:division=>calendarData.fixtures[division],
  matchVersusLabel:match=>match.a+' vs '+match.b,
  calendarCompletion:matches=>matches.length?'incomplete':'empty',
  calendarFormatStyle:()=>({key:'tcg',accent:'#2f80ed'}),
  matchSideDecks:(match,side)=>[match[side]],
  calendarType:{value:'league'},calendarDivision:{value:''},calendarSearch:{value:'deck'},
  calendarProfileScope:{type:'team',id:100,label:'Team A'}
};
vm.createContext(calendarContext);
vm.runInContext(Object.values(calendarOriginal).join('\n')+'\nthis.originalCalendarEvents=calendarEvents;this.originalFilter=filteredCalendarEvents;this.originalAlerts=operationalAlertBuckets;this.originalScope=calendarMatchBelongsToScope;this.originalActive=activeCalendarCompetitions;',calendarContext);
const plainCalendar = value=>JSON.parse(JSON.stringify(value));
const activeCalendar = ()=>calendarProjection.activeCalendarCompetitions(calendarData,calendarNorm);
const projectedCalendar = ()=>calendarProjection.calendarEvents(calendarData,{...calendarContext,activeCalendarCompetitions:activeCalendar});
const scopedCalendar = (match,scope)=>calendarProjection.calendarMatchBelongsToScope(match,scope,calendarData,calendarContext.matchSideDecks,calendarNorm);
assert.deepEqual(activeCalendar(),plainCalendar(calendarContext.originalActive()));
assert.deepEqual(projectedCalendar(),plainCalendar(calendarContext.originalCalendarEvents()));
assert.deepEqual(calendarProjection.operationalAlertBuckets(calendarContext.alertableMatchList,calendarContext.addDays,calendarContext.serverToday,calendarStatus,calendarContext.isPlayableDate),plainCalendar(calendarContext.originalAlerts()));
for(const scope of [{type:'deck',id:10,label:'Deck A'},{type:'team',id:100,label:'Team A'},null]){
  for(const match of calendarMatches) assert.equal(scopedCalendar(match,scope),calendarContext.originalScope(match,scope));
}
assert.deepEqual(calendarProjection.filteredCalendarEvents({calendarEvents:projectedCalendar,type:'league',division:'',search:'deck',normalize:calendarNorm,calendarProfileScope:calendarContext.calendarProfileScope,calendarMatchBelongsToScope:scopedCalendar}),plainCalendar(calendarContext.originalFilter()));
console.log('Calendar projection: original events, alerts, visibility, filters and scopes verified.');
const disabledCalendarData=JSON.parse(JSON.stringify(calendarData));
disabledCalendarData.competitions.forEach(c=>{c.execution_enabled=0;});
const disabledCalendar=calendarProjection.calendarEvents(disabledCalendarData,{...calendarContext,activeCalendarCompetitions:()=>calendarProjection.activeCalendarCompetitions(disabledCalendarData,calendarNorm)});
assert(disabledCalendar.every(e=>!e.competitionId),'Disabled event leaked a stored or fixture calendar row');
assert.equal(calendarProjection.activeCalendarCompetitions(disabledCalendarData,calendarNorm).length,0);
disabledCalendarData.competitions.forEach(c=>{c.execution_enabled=1;});
assert.deepEqual(calendarProjection.calendarEvents(disabledCalendarData,{...calendarContext,activeCalendarCompetitions:()=>calendarProjection.activeCalendarCompetitions(disabledCalendarData,calendarNorm)}),projectedCalendar(),'Reactivating must restore the same calendar entries');

// A league's stored calendar day uses its primary division even when the day's
// actual matches belong to its second division. Filter the matches, not the day.
const mixedDivisionEvents = [
  {id:'day-1',date:'2026-12-13',type:'league',division:'APEX_1',title:'Apex',completion:'incomplete',matches:[
    {id:101,division:'APEX_1',deck_a_id:10,estado:'FINALIZADA'},
    {id:102,division:'APEX_2',deck_a_id:20,estado:'PENDIENTE'}
  ]},
  {id:'day-2',date:'2026-12-14',type:'league',division:'APEX_1',title:'Apex',matches:[{id:103,division:'APEX_2',deck_a_id:10,estado:'PENDIENTE'}]},
  {id:'empty',type:'league',division:'APEX_2',title:'Planning',matches:[]},
];
const mixedBefore = JSON.stringify(mixedDivisionEvents);
const filterDivision = (division,scope=null)=>calendarProjection.filteredCalendarEvents({
  calendarEvents:()=>mixedDivisionEvents,type:'league',division,search:'',normalize:calendarNorm,
  calendarProfileScope:scope,calendarMatchBelongsToScope:(match,selected)=>match.deck_a_id===selected.id,
  calendarCompletion:matches=>matches.every(m=>m.estado==='FINALIZADA')?'complete':'incomplete'
});
assert.deepEqual(filterDivision('APEX_1').flatMap(e=>e.matches.map(m=>m.id)),[101]);
assert.equal(filterDivision('APEX_1')[0].completion,'complete','Completion belongs to the selected division');
assert.deepEqual(filterDivision('APEX_2').flatMap(e=>e.matches.map(m=>m.id)),[102,103],'Second division must remain visible on every date');
assert.deepEqual(filterDivision('APEX_2',{id:10}).flatMap(e=>e.matches.map(m=>m.id)),[103],'Deck and division scopes must intersect');
assert.deepEqual(filterDivision('APEX_2').map(e=>e.division),['APEX_2','APEX_2','APEX_2']);
assert.deepEqual(filterDivision('2').flatMap(e=>e.matches.map(m=>m.id)),[102,103],'Legacy division suffix remains supported');
assert.deepEqual(filterDivision('ELITE_2'),[]);
assert.deepEqual(filterDivision(''),mixedDivisionEvents,'No division filter must preserve the complete calendar');
assert.equal(JSON.stringify(mixedDivisionEvents),mixedBefore,'Filtering must never modify persisted schedule data');


const participantPolicy = require('../assets/source/javascript/shared/participant-policy.js');
const participantOriginal = JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/browser-participant-policy-originals.json'),'utf8'));
const participantDecks = [
  {id:1,team_id:10,format_codes:['tcg_advanced','goat']},
  {id:2,team_id:10,format_codes:['tcg_advanced']},
  {id:3,team_id:20,format_codes:['goat']},
  {id:4,team_id:0,format_codes:['tcg_advanced']},
];
let participantEvent = {id:9,season_id:1,type:'league',status:'draft'};
let participantFormat = 'tcg_advanced';
const participantData = {allDecks:participantDecks,leagueDeckAssignments:[{deck_id:3,season_id:1,competition_id:8,competition_name:'Other league'}]};
const participantContext = {
  data:participantData,currentCompetitionType:()=>participantEvent.type,
  normalizeStatusKey:calendarStatus,currentCompetitionConfig:()=>participantEvent,
  competitionConfigModal:{querySelector:()=>({value:participantFormat})},
  selectedCompetitionDivisionId:()=>'',selectedCompetitionParticipantsPerSide:()=>2,
  selectedCompetitionDecks:()=>participantDecks.slice(0,2),competitionUsesWorkflow:()=>false,
  deckMatchesCompetitionFormat:deck=>participantPolicy.compatibleParticipantRoster([deck],participantFormat)
};
vm.createContext(participantContext);
vm.runInContext(Object.values(participantOriginal).join('\n')+'\nthis.oldRoster=compatibleParticipantRoster;this.oldOther=participantOtherLeague;this.oldQualified=participantIsQualified;this.oldRestrictions=participantAddRestriction;this.oldEdit=competitionCanEditRoster;this.oldGroupCount=currentEligibleGroupCount;this.oldMatchCount=expectedQualifierMatchCount;this.oldTeams=eligibleTeamIdsForCompetition;',participantContext);
const qualified = deck=>participantPolicy.participantIsQualified(deck,participantContext.currentCompetitionConfig);
const otherLeague = deck=>participantPolicy.participantOtherLeague(deck,participantContext.currentCompetitionConfig,participantData);
for(const format of ['tcg_advanced','goat','custom','']) {
  participantFormat=format;
  for(const decks of [[],participantDecks.slice(0,1),participantDecks.slice(0,2),participantDecks.slice(1,3),participantDecks]) assert.equal(participantPolicy.compatibleParticipantRoster(decks,format),participantContext.oldRoster(decks));
}
for(const event of [{id:9,season_id:1,type:'league',status:'draft'},{id:9,season_id:1,type:'league',status:'active'},{type:'cup',status:'active'},{type:'cup',status:'completed'},{type:'cup',participant_source:'PREVIOUS_EVENT',admission:{ok:true,config:{},selection:{ids:[1]}}}]){
  participantEvent=event;
  assert.equal(participantPolicy.competitionCanEditRoster(event,participantContext.currentCompetitionType,calendarStatus),participantContext.oldEdit(event));
  for(const deck of participantDecks) {
    assert.equal(qualified(deck),participantContext.oldQualified(deck));
    assert.equal(otherLeague(deck),participantContext.oldOther(deck));
    assert.equal(participantPolicy.participantAddRestriction(deck,qualified,otherLeague),participantContext.oldRestrictions(deck));
  }
}
for(const n of [1,2,3,5,10,20]) for(const sides of [1,2,3]) for(const rounds of [1,2,3,5]) assert.equal(participantPolicy.expectedQualifierMatchCount(n,sides,rounds,()=>false),participantContext.oldMatchCount(n,sides,rounds));
participantFormat='tcg_advanced';
assert.equal(participantPolicy.currentEligibleGroupCount(2,participantContext.selectedCompetitionDivisionId,participantContext.selectedCompetitionDecks,participantContext.deckMatchesCompetitionFormat),participantContext.oldGroupCount(2));
assert.deepEqual([...participantPolicy.eligibleTeamIdsForCompetition('',2,participantData,participantContext.deckMatchesCompetitionFormat)],[...participantContext.oldTeams('',2)]);
const manualOptions = [{value:'',dataset:{}},{value:'1',dataset:{divisionId:'5',teamId:'10'}},{value:'2',dataset:{divisionId:'5',teamId:'10'}},{value:'3',dataset:{divisionId:'6',teamId:'20'}}];
const manualSelect = {options:manualOptions,selectedOptions:[manualOptions[0]],querySelectorAll:()=>manualOptions};
const manualController=participantPolicy.createManualMatchController({manualDeckSelects:[manualSelect],manualDivisionSelect:{value:'5'},manualParticipantsInput:{value:'2'},manualMatchFormatSelect:{value:'2v2'}});
assert.equal(manualController.manualParticipantsPerSide(),2);
assert.deepEqual([...manualController.manualEligibleTeamIds('5',2)],['10']);
assert.equal(manualController.manualDeckAllowed(manualOptions[1],null),true);
assert.equal(manualController.manualDeckAllowed(manualOptions[3],null),false);
console.log('Participant policy: format, admission, league exclusivity, qualifier count and manual controller verified.');

const eventPlanning = require('../assets/source/javascript/shared/event-planning.js');
const eventOriginal = JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/browser-event-planning-originals.json'),'utf8'));
const eventPlanMatches = [{competition_id:7,phase:'cup',ronda:1,estado:'FINALIZADA',result:'A'},{competition_id:7,phase:'cup',ronda:2,estado:'PENDIENTE'},{competition_id:8,phase:'league',estado:'FINALIZADA'}];
const eventPlanData = {competitions:[{id:1,type:'qualifier',status:'completed',division_id:4,ranking:[{id:1},{id:2}],ends_on:'2026-11-26'},{id:2,type:'qualifier',status:'finalizada',division_id:4,ranking:[{id:3}],ends_on:'2026-11-27'},{id:3,type:'qualifier',status:'active',division_id:4,ranking:[{id:4}]}],divisions:{A:{source_qualifier_id:7}}};
const previewNode={innerHTML:''};
const eventPlanContext={data:eventPlanData,normalizeStatusKey:calendarStatus,allMatchList:()=>eventPlanMatches,document:{querySelector:()=>previewNode},escapeHtml:s=>s,selectedCompetitionDivisionId:()=>4,selectedQualifierLoad:()=>eventPlanData.competitions[0],qualifierLoadModalNode:{querySelector:selector=>({value:selector.includes('from')?'2':'1'})}};
vm.createContext(eventPlanContext);
vm.runInContext(Object.values(eventOriginal).join('\n')+'\nthis.oldStatus=normalizeCompetitionStatus;this.oldLabel=competitionStatusLabel;this.oldMatches=competitionMatchesFor;this.oldPhase=latestCompetitionPhase;this.oldPreview=renderCompetitionActionPreview;this.oldQualifiers=completedQualifierOptions;this.oldRange=qualifierLoadRange;this.oldSubmit=submitCompetitionConfig;',eventPlanContext);
for(const status of ['draft','active','completed','FINALIZADA','anulada','pending_event','pendiente_configuracion','']) {
  assert.equal(eventPlanning.normalizeCompetitionStatus(status,calendarStatus),eventPlanContext.oldStatus(status));
  assert.equal(eventPlanning.competitionStatusLabel(status,calendarStatus),eventPlanContext.oldLabel(status));
}
assert.deepEqual(eventPlanning.competitionMatchesFor(7,()=>eventPlanMatches),plainCalendar(eventPlanContext.oldMatches(7)));
assert.equal(eventPlanning.latestCompetitionPhase(eventPlanMatches),eventPlanContext.oldPhase(eventPlanMatches));
for(const competition of [{id:7,type:'cup',deck_pool_count:3},{id:7,type:'qualifier'},{id:99,type:'league',division_count:2}]) {
  eventPlanContext.oldPreview(competition);
  assert.equal('<strong>Lectura preventiva</strong>'+eventPlanning.competitionPreviewLines(competition,()=>eventPlanMatches,eventPlanData.divisions).map(s=>'<span>'+s+'</span>').join(''),previewNode.innerHTML);
}
assert.deepEqual(eventPlanning.completedQualifierOptions(eventPlanData,()=>4,s=>eventPlanning.normalizeCompetitionStatus(s,calendarStatus)),plainCalendar(eventPlanContext.oldQualifiers()));
assert.deepEqual(eventPlanning.qualifierLoadRange(eventPlanData.competitions[0],'2','1'),plainCalendar(eventPlanContext.oldRange()));
let eventPlanWarnings=[];
eventPlanning.submitCompetitionConfig('start',{competitionConfigModal:{},data:{competitions:[{id:7}]},activeCompetitionConfigId:7,competitionPersistedMatchCount:()=>0,eventModelWarnings:()=>['blocked'],alert:s=>eventPlanWarnings.push(s)});
assert.deepEqual(eventPlanWarnings,['Modelo pendiente de implementacion/configuracion: blocked']);
console.log('Event planning: status, previews, qualifier ranges and submission guard verified.');


const auditBracketContext = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../assets/source/javascript/shared/audit-bracket-policy.js'), 'utf8'), auditBracketContext);
const auditBracket = auditBracketContext.window.StationXAuditBracketPolicy;
const normAudit = value => String(value || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
const legacyAudit = (filters, row) => {
  const q = normAudit(filters.query), k = normAudit(filters.kind), e = normAudit(filters.entity), a = normAudit(filters.action);
  const t = normAudit(row.text), re = normAudit(row.entity), ra = normAudit(row.action);
  return Boolean((q && !t.includes(q)) || (k && !t.includes(k)) || (e && re !== e) || (a && ra !== a));
};
for (const query of ['', 'acción', 'missing']) for (const kind of ['', 'deck']) for (const entity of ['', 'deck', 'event']) for (const action of ['', 'save', 'delete']) {
  const filters = {query,kind,entity,action};
  for (const row of [{text:'Acción Deck',entity:'deck',action:'save'},{text:'Evento',entity:'event',action:'delete'},{text:'',entity:'',action:''}]) {
    assert.equal(auditBracket.auditHidden(filters,row,normAudit),legacyAudit(filters,row));
  }
}
for (let size = 0; size <= 40; size++) {
  const pool = Array.from({length:size}, (_, i) => 'Deck ' + i);
  const pairs = [];
  for(let i=0;i<pool.length;i+=2) pairs.push([pool[i],pool[i+1] || 'Pasa directo']);
  assert.equal(JSON.stringify(auditBracket.pairRows(pool)),JSON.stringify(pairs));
  assert.equal(JSON.stringify(auditBracket.worldGroups(pool)),JSON.stringify(Array.from({length:6},(_,i)=>pool.slice(i*4,i*4+4))));
}
console.log('Audit and bracket policies: legacy filter and projection parity verified.');

// Exercise the actual capture adapter with delayed and failed HTTP responses.
(async function verifyDuelCheckpoints() {
  const liveSource = fs.readFileSync(path.join(__dirname, '../assets/source/javascript/10-live-duel-state.js'), 'utf8');
  const checkpointCode = liveSource.slice(liveSource.indexOf('  // Immutable checkpoints'));
  function deferred() { let resolve; const promise = new Promise(r => { resolve = r; }); return {promise, resolve}; }
  const requests = [], applied = [], statuses = [], listeners = {};
  const read = deferred(), write = deferred();
  let currentPayload = {duel_number:1, turn_count:0, lp_a:8000};
  let failNext = false, conflictNext = false;
  const context = {
    activeResultCaptureMatchId:'42', applyingLiveDuelState:false, liveDuelRevision:0,
    fetch() {}, FormData: class {},
    judgeLiveDuelPayload: () => currentPayload,
    applyLiveDuelState: state => applied.push(state),
    setLiveDuelStatus: (...args) => statuses.push(args),
    window: { addEventListener: (name, handler) => { listeners[name] = handler; }, StationXBrowserTransport: {
      async liveDuel(options) {
        requests.push(options);
        if (!options.operation) { await read.promise; return {response:{ok:true},data:{ok:true,revision:3,state:{turn_count:0}}}; }
        if (failNext) { failNext=false; throw new Error('offline'); }
        if (conflictNext) return {response:{ok:false,status:409},data:{state:{turn_count:99},revision:99}};
        if (requests.filter(r=>r.operation).length === 1) await write.promise;
        return {response:{ok:true},data:{ok:true,revision:options.revision+1,state:options.payload}};
      }
    }}
  };
  vm.createContext(context);
  vm.runInContext(checkpointCode + '\nthis.api={syncJudgeLiveDuel,scheduleJudgeLiveSync,flushJudgeLiveSync};', context);
  const api = context.api;
  assert.equal(await api.flushJudgeLiveSync(), true, 'Empty drain must not leave a permanently busy writer');
  const polling = api.syncJudgeLiveDuel();
  const saving = api.scheduleJudgeLiveSync();
  currentPayload.turn_count=1;
  api.scheduleJudgeLiveSync();
  read.resolve(); await polling;
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(applied.length,0,'Delayed poll cannot overwrite a local action');
  assert.equal(requests.filter(r=>r.operation).length,1,'Writes must be serialized');
  assert.equal(requests[1].payload.turn_count,0,'Checkpoint is immutable');
  assert.equal(requests[1].revision,3,'First write uses the completed read revision');
  context.activeResultCaptureMatchId='other'; // Closing/changing the dialog must not cancel the captured match.
  write.resolve(); assert.equal(await saving,true);
  assert.deepEqual(requests.filter(r=>r.operation).map(r=>[r.matchId,r.payload.turn_count,r.revision]),[['42',0,3],['42',1,4]]);
  assert.equal(applied.length,0,'Old match responses cannot alter the new dialog');
  context.activeResultCaptureMatchId='42';
  currentPayload={duel_number:1,turn_count:2,lp_a:0}; failNext=true;
  assert.equal(await api.scheduleJudgeLiveSync(),false);
  const unload={preventDefault(){this.prevented=true;}}; listeners.beforeunload(unload);
  assert.equal(unload.prevented,true,'Unsaved actions warn before leaving');
  assert.equal(await api.flushJudgeLiveSync(),true,'Failed checkpoint remains available for retry');
  assert.equal(applied.at(-1).lp_a,0,'Zero LP is persisted before final result submission');
  conflictNext=true; currentPayload.turn_count=3;
  assert.equal(await api.scheduleJudgeLiveSync(),false);
  assert.notEqual(applied.at(-1).turn_count,99,'Conflict cannot silently replace pending local work');
  const count=requests.length;
  assert.equal(await api.flushJudgeLiveSync(),false);
  assert.equal(requests.length,count,'Conflict requires review rather than overwriting another judge');
  const blockedMatch={id:'42',competition_can_execute:true};
  const blockedContext={...context,api:undefined,allMatchList:()=>[blockedMatch],closeResultLpCalculator(){},syncResultCaptureSummary(){},window:{addEventListener(){},StationXBrowserTransport:{async liveDuel(options){return {response:{ok:false,status:options.operation ? 422 : 409},data:{ok:false,read_only:!options.operation,message:'Evento desactivado'}};}}}};
  vm.createContext(blockedContext);
  vm.runInContext(checkpointCode+'\nthis.save=scheduleJudgeLiveSync;',blockedContext);
  assert.equal(await blockedContext.save(),false);
  assert.equal(blockedMatch.competition_can_execute,false,'A disabled response must lock an already-open capture');
  const lpSource=fs.readFileSync(path.join(__dirname,'../assets/source/javascript/14-life-point-calculator.js'),'utf8');
  assert(lpSource.includes('let saved = await flushJudgeLiveSync();'));
  assert(lpSource.includes('if (!saved)'));
  assert(!lpSource.includes('clearTimeout(liveDuelSyncTimer)'));
  console.log('Duel checkpoints: ordered writes, poll race, modal switch, retry, conflict and zero LP verified.');
})().catch(error=>{console.error(error);process.exitCode=1;});

// Isolated browser regression: use the real recovery, dice and submit adapters.
// All HTTP writes terminate at duel.test; no production match is modified.
async function verifyOpeningPersistence() {
  const { chromium } = require('playwright');
  const root = path.resolve(__dirname, '..');
  const read = name => fs.readFileSync(path.join(root, 'assets/source/javascript', name), 'utf8');
  const diceSource = read('09-capture-dice.js');
  const lpSource = read('14-life-point-calculator.js');
  const timerSource = read('11-duel-timer.js');
  const dashboardSource = read('13-results-dashboard.js');
  const planningSource = read('31-event-planning.js');
  function between(source, start, end) {
    const a = source.indexOf(start), b = source.indexOf(end, a);
    assert(a >= 0 && b > a, `Missing adapter boundary ${start}`);
    return source.slice(a, b);
  }
  const runtime = `(() => {
    let activeResultCaptureMatchId = '9001', applyingLiveDuelState = false, liveDuelRevision = 0;
    const resultCaptureModalNode = document.querySelector('[data-result-capture-modal]');
    window.testAvailability = competition => {const competitionConfigModal = document.querySelector('[data-availability-fixture]');${between(planningSource,'    const enabled = Number(competition.execution_enabled',"    activeCompetitionConfigId = String(competition.id || '');")}};
    const match = window.initialMatch;
    const resultLpState = {duel:1,start_a:8000,start_b:8000,history:[...Array.from({length:8},(_,i)=>({side:'a',operation:'subtract',before:8000-i*100,after:7900-i*100})),...Array.from({length:3},(_,i)=>({side:'B',operation:'add',before:8000+i*200,after:8200+i*200}))]};
    const allMatchList = () => [match];
    const resultLpStorageKey = n => 'lp-test-' + n;
    const duelTimerElapsed = runtime => Number(runtime.baseElapsed || 0);
    const persistDuelTimer = () => {};
    const updateResultDie = () => {};
    const matchSideLabel = (match,side) => side === 'a' ? 'Player A' : 'Player B';
    const validateSurrenderTurn = () => true;
    const setResultSaveState = value => { document.querySelector('[data-result-save-state]').textContent = value; };
    const rollOpeningDice = () => ({a:3,b:4,winner:'B',attempts:[{a:3,b:4}]});
    const syncResultCaptureSummary = () => { document.querySelector('[name=result_duel_details]').value = JSON.stringify(captureDuelDetails()); };
    ${between(diceSource,'  function parseJsonValue(', '  function setResultCaptureText(')}
    ${between(diceSource,'  function selectedCaptureMatch(', '  function setResultArenaArt(')}
    ${read('10-live-duel-state.js').split('// @runtime-start')[1]}
    ${between(timerSource,'  function beginDuel(', '  function soundDuelAlarm(')}
    ${between(lpSource, "    const rollButton = resultCaptureModalNode.querySelector('[data-result-roll-dice]');", '    duelTimerConfirmNode?.querySelector(')}
    ${between(lpSource,"    resultCaptureModalNode.querySelector('[data-result-lp-history-open]')","    const resultLpApply = resultCaptureModalNode.querySelector('[data-result-lp-apply]');")}
    const form = resultCaptureModalNode.querySelector('[data-result-capture-form]');
    ${between(lpSource, "    let submittingPersistedResult = false;", '\n  }\n\n  syncResultRoundOptions();')}
    resultCaptureModalNode.addEventListener('click',async event=>{${between(dashboardSource,"    const endTurn = event.target.closest('[data-result-turn-end]');","    const toggle = event.target.closest('[data-result-timer-toggle]');")}});
    document.querySelector('[data-test-begin]').addEventListener('click',()=>beginDuel(1,'none'));
    window.testCapture={syncJudgeLiveDuel,flushJudgeLiveSync,scheduleJudgeLiveSync,captureDuelDetails,judgeLiveDuelPayload,
      seedPhantom(){duelTimerState.set(1,{duelStarted:true});},
      isStarted(){return Boolean(duelTimerState.get(1)?.duelStarted);}};
    void syncJudgeLiveDuel();
  })();`;
  new vm.Script(runtime, {filename:'capture-browser-runtime.js'});
  const controls = Array.from({length:5}, (_,i)=>i+1).map(n=>`
    <input data-result-capture-duel="${n}" name="d${n}">
    <input data-result-capture-method="${n}"><input data-result-capture-turns="${n}">
    <input data-result-capture-lp-a="${n}" value="8000"><input data-result-capture-lp-b="${n}" value="8000">
    <input data-result-duel-turn-choice="${n}" type="hidden">
    <span data-result-duel-dice-a="${n}"></span><span data-result-duel-dice-b="${n}"></span>`).join('');
  const availabilityMarkup = `<section data-availability-fixture><form data-original-configuration><input name=action value=configure_competition></form><input form=competitionAvailabilityForm name=action value=set_competition_enabled><input form=competitionAvailabilityForm name=competition_id data-competition-availability-id><input form=competitionAvailabilityForm name=expected_enabled data-competition-availability-expected><input form=competitionAvailabilityForm name=execution_enabled data-competition-availability-value><span data-competition-availability-label></span><button form=competitionAvailabilityForm data-competition-availability-toggle></button><form id=competitionAvailabilityForm></form></section>`;
  const markup = `<!doctype html><html><head><style>${fs.readFileSync(path.join(root,'assets/modules/matches/turn-confirmation.css'),'utf8')}${fs.readFileSync(path.join(root,'assets/modules/matches/lp-history.css'),'utf8')}</style></head><body><main data-result-capture-modal>
    <form data-result-capture-form method="POST" action="/">
    <input name="action" value="save_match_result" type="hidden"><input name="match_id" value="9001" type="hidden">
    <input name="result_dice_roll" data-result-capture-dice-json type="hidden">
    <input name="result_turn_choice" data-result-capture-turn-choice type="hidden">
    <input name="result_duel_details" type="hidden">${controls}
    <p data-result-live-sync></p><p data-result-save-state></p><p data-result-capture-dice-summary></p>
    <button type="button" data-result-roll-dice>Lanzar dado</button>
    <section data-result-turn-choice-panel hidden><p data-result-turn-choice-question></p>
    <button type="button" data-result-turn-select="first">Primero</button>
    <button type="button" data-result-turn-select="second">Segundo</button></section>
    <button type="button" data-test-begin>Comenzar duelo</button><button type="button" data-result-turn-end="1">Terminar turno</button>
    <button type="button" data-result-lp-history-open>Historial de LP</button><button type="submit" data-result-capture-save>Guardar cambios</button></form></main>
    ${availabilityMarkup}<script>window.initialMatch=__MATCH__;</script></body></html>`;
  const browser = await chromium.launch({headless:true});
  try {
    for (const width of [390,1440]) {
      const context = await browser.newContext({viewport:{width,height:850}});
      const page = await context.newPage();
      const choice = width === 390 ? 'segundo' : 'primero';
      const expectedStarts = choice === 'segundo' ? 'A' : 'B';
      const errors = [], checkpoints = [], posts = [];
      let state = {duel_number:1,status:'setup',turn_count:0,turn_history:[],lp_a:8000,lp_b:8000}, revision=1;
      let savedMatch = {id:9001,duels:[],duel_details:'[]'};
      page.on('pageerror',error=>{ errors.push(error.message); console.error('Capture browser error:',error.message); });
      await page.route('https://duel.test/**', async route=>{
        const request=route.request(), url=new URL(request.url());
        if (url.searchParams.get('api')==='duel_session') {
          if(request.method()==='POST') {
            const values=Object.fromEntries([...request.postData().matchAll(/name="([^"]+)"\r\n\r\n([^]*?)(?=\r\n------)/g)].map(m=>[m[1],m[2]]));
            const incoming=JSON.parse(values.payload);
            assert.equal(Number(values.revision),revision);
            state=incoming; revision++; checkpoints.push(JSON.parse(JSON.stringify(state)));
          }
          return route.fulfill({json:{ok:true,state,revision}});
        }
        if(request.method()==='POST') {
          const values=Object.fromEntries(new URLSearchParams(request.postData()));
          posts.push(values);
          savedMatch={...savedMatch,dice_roll:values.result_dice_roll,turn_choice:values.result_turn_choice,duel_details:values.result_duel_details};
          return route.fulfill({contentType:'text/html',body:markup.replace('__MATCH__',JSON.stringify(savedMatch))});
        }
        return route.fulfill({contentType:'text/html',body:markup.replace('__MATCH__',JSON.stringify(savedMatch))});
      });
      await page.addInitScript(read('shared/browser-transport.js'));
      await page.addInitScript(fs.readFileSync(path.join(root,'assets/modules/matches/turn-confirmation.js'),'utf8'));
      await page.addInitScript(fs.readFileSync(path.join(root,'assets/modules/matches/lp-history.js'),'utf8'));
      await page.addInitScript(`document.addEventListener('DOMContentLoaded',()=>{${runtime}})`);
      await page.goto('https://duel.test/');
      await page.waitForFunction(()=>Boolean(document.querySelector('[data-result-live-sync]').textContent));
      assert.deepEqual(errors,[]);
      await page.evaluate(()=>window.testAvailability({id:27,execution_enabled:0}));
      assert.equal(await page.textContent('[data-competition-availability-toggle]'),'Activar');
      assert.deepEqual(await page.evaluate(()=>Object.fromEntries(new FormData(document.querySelector('#competitionAvailabilityForm')))),{action:'set_competition_enabled',competition_id:'27',expected_enabled:'0',execution_enabled:'1'});
      assert.equal(await page.evaluate(()=>document.querySelector('[data-availability-fixture] form').dataset.originalConfiguration),'');
      await page.evaluate(()=>window.testAvailability({id:27,execution_enabled:1}));
      assert.equal(await page.textContent('[data-competition-availability-toggle]'),'Desactivar');
      assert((await page.textContent('[data-result-live-sync]')).includes('Sincronizado'), await page.textContent('[data-result-live-sync]'));
      assert.equal(await page.evaluate(async()=>{window.testCapture.seedPhantom();await window.testCapture.syncJudgeLiveDuel();return window.testCapture.isStarted();}),false,'A stale browser cache cannot start a server-side setup duel');
      await page.click('[data-result-roll-dice]');
      await page.waitForFunction(()=>document.querySelector('[data-result-live-sync]').textContent.includes('Guardado'));
      assert.equal(checkpoints[0].dice_a,3); assert.equal(checkpoints[0].dice_b,4);
      assert.equal(checkpoints[0].dice_winner,'B');
      assert.equal(checkpoints[0].turn_decision,'');
      await page.reload();
      await page.waitForFunction(()=>!document.querySelector('[data-result-turn-choice-panel]').hidden);
      assert((await page.textContent('[data-result-capture-dice-summary]')).includes('3'));
      assert.equal(await page.inputValue('[data-result-capture-turn-choice]'),'');
      await page.click(`[data-result-turn-select=${choice === 'segundo' ? 'second' : 'first'}]`);
      await page.waitForFunction(()=>document.querySelector('[data-result-live-sync]').textContent.includes('Guardado'));
      assert.equal(state.starts_player,expectedStarts); assert.equal(state.turn_decision,choice);
      await page.reload();
      await page.waitForFunction(value=>document.querySelector('[data-result-capture-turn-choice]').value.includes(value),choice);
      assert.equal(await page.evaluate(()=>window.testCapture.isStarted()),false,'Choosing the start does not start the duel');
      await page.click('[data-test-begin]');
      await page.waitForFunction(()=>document.querySelector('[data-result-live-sync]').textContent.includes('Guardado'));
      assert.equal(state.status,'running');
      await page.reload();
      await page.waitForFunction(()=>window.testCapture?.isStarted());
      const opening=JSON.parse(await page.inputValue('[data-result-capture-dice-json]'));
      assert.deepEqual([opening.a,opening.b,opening.winner,opening.chosen_by,opening.choice,opening.starts],[3,4,'B','B',choice,expectedStarts]);
      const beforeHistoryWrites=checkpoints.length;
      await page.click('[data-result-lp-history-open]');
      await page.locator('.result-lp-history-dialog[open]').waitFor();
      assert.equal(await page.locator('[data-lp-history-player=a] li').count(),8,'History shows more than the six-item summary');
      assert.equal(await page.locator('[data-lp-history-player=b] li').count(),3,'Each player has separate changes');
      assert((await page.textContent('[data-lp-history-player=a]')).includes('Antes: 8.000 LP'));
      assert((await page.textContent('[data-lp-history-player=b]')).includes('Después: 8.200 LP'));
      const historyBounds=await page.locator('.result-lp-history-dialog').boundingBox();
      assert(historyBounds.x>=0 && historyBounds.x+historyBounds.width<=width);
      await page.click('[data-lp-history-close]');
      assert.equal(checkpoints.length,beforeHistoryWrites,'Opening history cannot write LP');
      await page.evaluate(()=>window.StationXLpHistory.open({duel:2,history:[],players:{a:'Another A',b:'Another B'}}));
      assert.equal(await page.locator('.result-lp-history-dialog li').count(),0,'Other duels cannot retain previous history');
      assert((await page.textContent('.result-lp-history-dialog')).includes('Duelo D2'));
      assert((await page.textContent('[data-lp-history-player=a]')).includes('Sin movimientos registrados'));
      await page.keyboard.press('Escape');
      await page.locator('.result-lp-history-dialog[open]').waitFor({state:'hidden'});
      const beforeTurnWrites=checkpoints.length;
      await page.click('[data-result-turn-end]');
      await page.locator('dialog[open]').waitFor();
      assert.equal(await page.textContent('.result-turn-confirmation h2'),'Pasar al siguiente turno');
      assert.equal(checkpoints.length,beforeTurnWrites,'Opening the confirmation cannot save a turn');
      const dialogBounds=await page.locator('.result-turn-confirmation').boundingBox();
      assert(dialogBounds.x>=0 && dialogBounds.x+dialogBounds.width<=width,'Confirmation fits the viewport');
      await page.click('[data-turn-cancel]');
      await page.locator('dialog[open]').waitFor({state:'hidden'});
      assert.equal(state.turn_count,0,'Cancel must not finish the turn');
      await page.click('[data-result-turn-end]');
      await page.keyboard.press('Escape');
      await page.locator('dialog[open]').waitFor({state:'hidden'});
      assert.equal(checkpoints.length,beforeTurnWrites,'Escape must not save a turn');
      await page.click('[data-result-turn-end]');
      await page.click('[data-turn-confirm]');
      await page.waitForFunction(()=>document.querySelector('[data-result-capture-turns="1"]').value==='1' && document.querySelector('[data-result-live-sync]').textContent.includes('Guardado'));
      assert.equal(checkpoints.length,beforeTurnWrites+1,'Confirm saves exactly one turn');
      assert.equal(state.turn_count,1);
      assert.equal(state.active_side,expectedStarts==='A'?'B':'A');
      await Promise.all([page.waitForNavigation(),page.click('[data-result-capture-save]')]);
      assert.equal(posts.length,1,'Save must submit once after the live-state acknowledgement');
      const posted=JSON.parse(posts[0].result_dice_roll), detail=JSON.parse(posts[0].result_duel_details)[0];
      assert.equal(posted.choice,choice); assert.equal(posted.starts,expectedStarts);
      assert.equal(detail.turn_chosen_by,'B'); assert.equal(detail.duel_started,true);
      assert.equal(detail.dice_winner,'B'); assert.equal(detail.turn_decision,choice);
      assert.deepEqual(errors,[]);
      await context.close();
    }
  } finally { await browser.close(); }
  console.log('Duel opening, LP history and turn confirmation: reload, first/second choice, cancel/Escape/confirm, persistence and native POST verified at 390/1440px.');
}
verifyOpeningPersistence().catch(error=>{console.error(error);process.exitCode=1;});


// Scoped league/division availability: shared infrastructure and native modal.
{
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {chromium} = require('playwright');
const assets = path.join(__dirname, '../assets');
const policy = require('../assets/modules/events/availability-policy.js');
const projection = require('../assets/source/javascript/shared/calendar-projection.js');
const data = {serverToday:'2026-12-12',competitions:[{id:1,type:'league',active:1,status:'active',execution_enabled:1,name:'Apex'},{id:2,type:'cup',active:1,status:'active',execution_enabled:1,name:'Cup'}],divisions:{A:{id:11,name:'Primera división',league_competition_id:1,execution_enabled:1},B:{id:12,name:'Segunda división',league_competition_id:1,execution_enabled:0}},fixtures:{A:[{ronda:1,matches:[{id:1,division:'A',competition_id:1,scheduled_on:'2026-12-12',starts_at:'19:00',estado:'PENDIENTE'}]}],B:[{ronda:1,matches:[{id:2,division:'B',competition_id:1,scheduled_on:'2026-12-12',starts_at:'20:00',estado:'PENDIENTE'},{id:3,division:'B',competition_id:1,scheduled_on:'2026-12-13',estado:'PENDIENTE'}]}]},events:[{id:1,competition_id:1,division_code:'A',event_date:'2026-12-12',event_type:'league'},{id:2,competition_id:1,division_code:'A',event_date:'2026-12-13',event_type:'league'}]};
const matches=()=>Object.values(data.fixtures).flatMap(rs=>rs.flatMap(r=>r.matches));
const norm=v=>String(v||'').toLowerCase();
const calendar=()=>projection.calendarEvents(data,{activeCalendarCompetitions:()=>projection.activeCalendarCompetitions(data,norm),allMatchList:matches,normalize:norm,styleForEvent:()=>({accent:'#fff',label:'Liga'}),fixtureRoundsFor:k=>data.fixtures[k],matchVersusLabel:()=>'',calendarCompletion:()=> 'incomplete',normalizeStatusKey:norm,calendarFormatStyle:()=>({key:'tcg',accent:'#fff'})});
const before=JSON.stringify(matches());
assert(policy.matchEnabled(data,matches()[0]));
assert(!policy.matchEnabled(data,matches()[1]));
assert.deepEqual(calendar().flatMap(e=>e.matches.map(m=>m.id)),[1]);
const daily={window:{StationXAvailability:policy}};
vm.runInNewContext(fs.readFileSync(path.join(assets,'daily-duels.js'),'utf8'),daily);
assert.deepEqual(Array.from(daily.window.YgoDailyDuels.build(data,matches()),m=>m.id),[1]);
data.divisions.A.execution_enabled=0;
assert.deepEqual(calendar(),[],'Stored empty league days must not leak when every division is disabled');
data.divisions.B.execution_enabled=1;
assert.deepEqual(calendar().flatMap(e=>e.matches.map(m=>m.id)),[2,3]);
data.competitions[0].execution_enabled=0;
assert.deepEqual(calendar(),[],'Master event disable overrides division flags');
assert.equal(JSON.stringify(matches()),before,'Availability cannot remove fixtures or dates');
data.competitions[0].execution_enabled=1;
data.divisions.A.execution_enabled=1;
data.divisions.B.execution_enabled=0;

(async()=>{
  const browser=await chromium.launch({headless:true});
  try {
    const source=fs.readFileSync(path.join(__dirname,'../includes/presentation/screens/evento_ficha.php'),'utf8');
    const card=source.slice(source.indexOf('<div class="panel compact-panel mb-3" data-competition-availability-card>'),source.indexOf('<form method="post"'));
    const start=source.indexOf('<dialog class="event-availability-dialog"');
    const modal=source.slice(start,source.indexOf('</dialog>',start)+9);
    for(const width of [1440,390]){
      const page=await browser.newPage({viewport:{width,height:900}});
      await page.setContent(card+modal);
      await page.addStyleTag({path:path.join(assets,'modules/events/availability.css')});
      await page.addScriptTag({path:path.join(assets,'modules/events/availability-policy.js')});
      await page.addScriptTag({path:path.join(assets,'modules/events/availability-ui.js')});
      await page.evaluate(data=>{
        window.fixtureData=data;window.sent=[];
        document.querySelector('#competitionAvailabilityForm').addEventListener('submit',e=>{e.preventDefault();window.sent.push(Array.from(new FormData(e.target)));});
        window.StationXEventAvailabilityUi.configure(data.competitions[0],data);
      },data);
      await page.locator('[data-competition-availability-toggle]').click();
      assert(await page.locator('dialog').evaluate(n=>n.open));
      assert.equal(await page.locator('[name="division_ids[]"]').count(),2);
      await page.selectOption('[data-event-availability-scope]','divisions');
      assert(await page.locator('[data-event-availability-save]').isDisabled());
      await page.locator('[name="division_ids[]"][value="12"]').check();
      await page.selectOption('[data-event-availability-action]','1');
      await page.locator('[data-event-availability-save]').click();
      const sent=await page.evaluate(()=>window.sent[0]);
      assert.deepEqual(sent.filter(([k])=>k==='division_ids[]'),[['division_ids[]','12']]);
      const fields=Object.fromEntries(sent);
      assert.equal(fields.competition_id,'1');assert.equal(fields.execution_enabled,'1');assert.equal(fields.expected_enabled,'1');assert.equal(fields.availability_scope,'divisions');
      assert.deepEqual(JSON.parse(fields.expected_divisions),{11:1,12:0});
      await page.locator('[data-event-availability-all]').click();
      assert.equal(await page.locator('[name="division_ids[]"]:checked').count(),2);
      await page.selectOption('[data-event-availability-scope]','event');
      await page.selectOption('[data-event-availability-action]','0');
      await page.locator('[data-event-availability-save]').click();
      assert.equal(await page.evaluate(()=>window.sent[1].filter(([k])=>k==='division_ids[]').length),0);
      await page.locator('[data-event-availability-close]').last().click();
      await page.locator('[data-competition-availability-toggle]').click();
      await page.keyboard.press('Escape');
      await page.waitForFunction(()=>!document.querySelector('dialog').open);
      assert.equal(await page.evaluate(()=>window.sent.length),2,'Cancel/Escape must never submit');
      await page.locator('[data-competition-availability-toggle]').click();
      await page.evaluate(()=>window.StationXEventAvailabilityUi.configure(window.fixtureData.competitions[1],window.fixtureData));
      assert.equal(await page.locator('dialog').evaluate(n=>n.open),false,'Changing events closes an older selection');
      await page.locator('[data-competition-availability-toggle]').click();
      assert(await page.locator('[data-event-availability-scope] option[value="divisions"]').evaluate(n=>n.disabled));
      assert(await page.locator('[data-event-availability-divisions]').isHidden());
      assert(await page.locator('dialog').evaluate(n=>n.getBoundingClientRect().width<=innerWidth));
      await page.close();
    }
  } finally { await browser.close(); }
  console.log('Availability modal: league, selected/all divisions, payload, cancellation, calendar and daily visibility verified at 390/1440px.');
})().catch(e=>{console.error(e);process.exitCode=1;});

}

// A persisted historical snapshot must never hide newly assigned league decks.
{
  const adapter = fs.readFileSync(path.join(__dirname, '../assets/source/javascript/31-event-planning.js'),'utf8');
  const begin = adapter.indexOf('      let ranking =');
  const end = adapter.indexOf('      const activeDivision =',begin);
  assert(begin >= 0 && end > begin);
  const live = [{id:10,name:'Existing',pj:1},{id:735,name:'Angelechy',pj:0},{id:737,name:'Raise Moon',pj:0}];
  const result = vm.runInNewContext(adapter.slice(begin,end)+'\nranking', {byDivision:true,competition:{ranking:live},snapshotRows:[{deck_id:10,position:1}],activeKey:'current'});
  assert.deepEqual(Array.from(result,r=>r.id),[10,735,737],'Historical snapshots cannot remove a new deck or an entire new division');
}
