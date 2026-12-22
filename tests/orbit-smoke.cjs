const { chromium } = require('playwright');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--enable-webgl', '--use-gl=angle', '--use-angle=swiftshader'] });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await context.newPage();
  const pageErrors = [];
  const consoleErrors = [];
  page.on('pageerror', error => pageErrors.push(error.stack || error.message));
  page.on('console', message => { if (message.type() === 'error') consoleErrors.push(message.text()); });
  const base = process.env.ORBIT_TEST_URL || 'http://127.0.0.1:4173/';
  const report = [];
  const check = (name, condition) => { assert.ok(condition, name); report.push('PASS ' + name); };
  try {
    await page.goto(base + (base.includes('?') ? '&' : '?') + 'orbit-test=1', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.locator('#loginGate').waitFor({ state: 'visible', timeout: 20000 });
    check('tela inicial de login aparece', await page.locator('#loginGate').isVisible());

    const pilot = 'CI' + Date.now().toString().slice(-8);
    await page.locator('#gatePilot').fill(pilot);
    await page.locator('#gatePassword').fill('orbit-ci-2026');
    await page.locator('#gateSignup').click();
    try { await page.waitForFunction(() => document.querySelector('#loginGate').classList.contains('authenticated'), null, { timeout: 10000 }); } catch (error) { throw new Error('Falha após criar conta. gateMessage=' + await page.locator('#gateMessage').innerText().catch(() => 'ausente') + '; pageErrors=' + pageErrors.join(' | ') + '; consoleErrors=' + consoleErrors.slice(0,8).join(' | ') + '; localDB=' + await page.evaluate(() => localStorage.getItem('orbit-local-database-v2')) + '; ' + error.message); }
    check('criação de perfil libera a central', await page.locator('#loginGate').isHidden());
    check('sessão é gravada localmente', !!(await page.evaluate(() => localStorage.getItem('orbit-local-session-v1'))));
    check('tráfego fica bloqueado no nível inicial', await page.locator('[data-module="aviation"]').isDisabled());
    check('memória orbital exige nível 2', await page.locator('#memoryStart').isDisabled());
    check('escudo exige nível 10', await page.locator('#shieldToggle').isDisabled());
    await page.locator('[data-module="operations"]').click();
    check('loja libera primeiro apenas o ajudante geral', !(await page.locator('.staff-card').filter({hasText:'Ajudante Geral'}).locator('button').isDisabled()) && (await page.locator('.staff-card').filter({hasText:'Assistente de Controle'}).innerText()).includes('BLOQUEADO'));
    const coinsBeforeHelper = await page.locator('#orbitCoins').innerText();
    await page.locator('.staff-card').filter({hasText:'Ajudante Geral'}).locator('button').click();
    check('contratação do ajudante desconta 35 moedas', (await page.locator('#orbitCoins').innerText()).includes('125') && coinsBeforeHelper.includes('160'));
    check('funcionário contratado aparece como contratado', (await page.locator('.staff-card').filter({hasText:'Ajudante Geral'}).innerText()).includes('CONTRATADO'));
    await page.locator('[data-module="hangar"]').click();
    await page.evaluate(() => {
      const db = JSON.parse(localStorage.getItem('orbit-local-database-v2'));
      const pilot = localStorage.getItem('orbit-local-session-v1');
      let xp = 20; for (let level = 1; level < 40; level++) xp += 100 + (level - 1) * 60;
      db.users[pilot].xp = xp;
      db.users[pilot].level = 40;
      db.users[pilot].coins = 10000;
      db.users[pilot].ships = [1, 2, 3].map(n => ({ id: 'legacy-' + n, name: 'Nave antiga ' + n, config: {}, createdAt: Date.now() - n }));
      localStorage.setItem('orbit-local-database-v2', JSON.stringify(db));
    });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.querySelector('#loginGate').classList.contains('authenticated'));
    await page.locator('[data-module="hangar"]').click();
    await page.locator('[data-view="hangar"] details').first().evaluate(el => { el.open = true; });
    check('três naves antigas são preservadas ao atualizar', await page.locator('#savedShips .flightrow').count() === 3);
    check('missão reconhece as três naves já existentes', await page.locator('#orbitMissions').innerText().then(v => v.includes('CONCLUÍDA')));
    await page.locator('#alertQuietToggle').click();

    await page.locator('#saveShip').click();
    await page.locator('#savedShips button').filter({ hasText: 'Apagar' }).first().waitFor({ state: 'visible' });
    check('nave é salva sem substituir as três anteriores', await page.locator('#savedShips .flightrow').count() === 4);
    check('missões diárias aparecem no hangar', await page.locator('#orbitMissions').innerText().then(v => v.includes('Engenheiro iniciante')));
    check('missão de construção foi concluída', await page.locator('#orbitMissions').innerText().then(v => v.includes('CONCLUÍDA')));

    await page.locator('#savedShips button').filter({ hasText: 'Apagar' }).last().click();
    await page.waitForFunction(() => document.querySelectorAll('#savedShips .flightrow').length === 3);
    check('apagar nave não remove as três naves antigas', await page.locator('#savedShips .flightrow').count() === 3);

    await page.locator('#saveShip').click();
    await page.locator('#savedShips button').filter({ hasText: 'Apagar' }).first().waitFor({ state: 'visible' });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.querySelector('#loginGate').classList.contains('authenticated'), null, { timeout: 15000 });
    check('sessão permanece após atualizar a página', await page.locator('#loginGate').isHidden());
    check('quatro naves permanecem após atualizar a página', await page.locator('#savedShips .flightrow').count() === 4);
    await page.locator('[data-module="settings"]').click();
    check('painel da conta fica acessível em Configurações', await page.locator('#orbitLogout').isVisible());
    await page.locator('[data-module="settings"]').click();
    await page.locator('#orbitLogout').click();
    await page.locator('#loginGate').waitFor({ state: 'visible' });
    await page.locator('#gatePilot').fill(pilot);
    await page.locator('#gatePassword').fill('orbit-ci-2026');
    await page.locator('#gatePassword').press('Enter');
    await page.waitForFunction(() => document.querySelector('#loginGate').classList.contains('authenticated'));
    check('login com senha e Enter libera a central após sair', await page.locator('#loginGate').isHidden());
    await page.locator('[data-module="hangar"]').click();
    const fleetBefore = await page.evaluate(() => window.__ORBIT_TEST__.getOrbitFleetCount());
    await page.locator('#savedShips button').filter({hasText:'Carregar'}).nth(0).click();
    await page.locator('#savedShips button').filter({hasText:'Carregar'}).nth(1).click();
    const fleetAfter = await page.evaluate(() => window.__ORBIT_TEST__.getOrbitFleetCount());
    check('duas naves diferentes podem permanecer simultaneamente em órbita', fleetAfter >= fleetBefore + 2);
    await page.locator('[data-module="operations"]').click();
    await page.locator('#alertQuietToggle').click();
    check('saldo inicial de moedas aparece', (await page.locator('#orbitCoins').innerText()).includes('moedas'));
    const analyst = page.locator('.staff-card').filter({ hasText: 'Analista de tráfego' });
    await analyst.locator('button').click();
    check('analista de tráfego pode ser contratado', (await analyst.innerText()).includes('CONTRATADO'));
    await page.locator('[data-module="hangar"]').click();
    check('missão de contratação é concluída', await page.locator('#orbitMissions').innerText().then(v => v.includes('Montar equipe') && v.includes('CONCLUÍDA')));
    await page.locator('[data-module="operations"]').click();
    await analyst.locator('button').click();
    await page.waitForFunction(() => document.querySelector('#staffStatus').innerText.includes('concluiu a operação'), null, { timeout: 20000 });
    check('operação delegada concede recompensa', (await page.locator('#staffStatus').innerText()).includes('+6 XP'));
    await page.locator('[data-module="hangar"]').click();

    const xpBeforeDodge = Number((await page.locator('#orbitXP').innerText()).replace(/[^0-9]/g, ''));
    await page.locator('#gameStart').click();
    await page.locator('#gamePause').click();
    check('jogo de desvio pausa', (await page.locator('#gameStatus').innerText()).includes('pausado'));
    await page.locator('#gamePause').click();
    await page.locator('#gameEnd').click();
    await page.waitForTimeout(300);
    const xpAfterDodge = Number((await page.locator('#orbitXP').innerText()).replace(/[^0-9]/g, ''));
    check('jogo de desvio concede XP ao encerrar', xpAfterDodge > xpBeforeDodge);
    await page.locator('#dodgeLeaderboard').evaluate(el => { el.closest('details').open = true; });
    check('ranking do jogo de desvio recebe pontuação', (await page.locator('#dodgeLeaderboard').innerText()).includes(pilot));

    const xpBeforeTiming = Number((await page.locator('#orbitXP').innerText()).replace(/[^0-9]/g, ''));
    await page.locator('#timingStart').click();
    await page.waitForTimeout(250);
    await page.locator('#timingStop').click();
    await page.waitForTimeout(300);
    const xpAfterTiming = Number((await page.locator('#orbitXP').innerText()).replace(/[^0-9]/g, ''));
    check('desafio de janela concede XP', xpAfterTiming > xpBeforeTiming);
    await page.locator('#timingLeaderboard').evaluate(el => { el.closest('details').open = true; });
    check('ranking do desafio recebe pontuação', (await page.locator('#timingLeaderboard').innerText()).includes(pilot));
    await page.locator('#quizStart').click();
    for (let i = 0; i < 5; i++) {
      await page.locator('#quizAnswers button').first().click();
      if (i < 4) await page.waitForTimeout(500);
    }
    await page.waitForFunction(() => document.querySelector('#quizStatus').innerText.includes('Pontuação:'));
    check('quiz de exploração conclui rodada', (await page.locator('#quizStatus').innerText()).includes('Pontuação:'));
    await page.locator('#quizLeaderboard').evaluate(el => { el.closest('details').open = true; });
    check('ranking do quiz recebe pontuação', (await page.locator('#quizLeaderboard').innerText()).includes(pilot));
    await page.evaluate(() => { window.__ORBIT_TEST__.submitGameScore('quiz', 999999, true); window.__ORBIT_TEST__.submitGameScore('quiz', 120, true); });
    const bestQuizRows = await page.locator('#quizLeaderboard .flightrow').filter({ hasText: pilot }).count();
    check('ranking mantém apenas a maior pontuação do mesmo piloto', bestQuizRows === 1 && (await page.locator('#quizLeaderboard').innerText()).includes('999999 pts'));
    await page.locator('#memoryStart').click();
    await page.waitForFunction(() => document.querySelector('#memoryStatus').innerText.includes('observe:'));
    check('memória orbital inicia padrão de cores', (await page.locator('#memoryStatus').innerText()).includes('Padrão'));


    await page.locator('[data-module="space"]').click();
    await page.locator('#zoomIn').click();
    await page.locator('#zoomOut').click();
    await page.waitForTimeout(1200);
    await page.locator('#captureSpace').click();
    await page.waitForTimeout(300);
    const photos = await page.evaluate(() => {
      const db = JSON.parse(localStorage.getItem('orbit-local-database-v2') || '{"users":{}}');
      const pilot = localStorage.getItem('orbit-local-session-v1');
      return db.users[pilot]?.photos?.length || 0;
    });
    const photoStatus = await page.locator('#orbitAuthMessage').innerText().catch(() => 'sem status');
    const hudStatus = await page.locator('#hud').innerText().catch(() => 'sem HUD');
    check('fotografia 3D é salva na galeria local (fotos=' + photos + '; status=' + photoStatus + '; HUD=' + hudStatus + ')', photos > 0);
    await page.locator('[data-module="hangar"]').click();
    await page.locator('#captureBlueprint').click();
    await page.waitForFunction(() => { const db=JSON.parse(localStorage.getItem('orbit-local-database-v2'));const p=localStorage.getItem('orbit-local-session-v1');return (db.users[p]?.photos||[]).some(x=>x.title.includes('Planta da nave')); });
    check('planta da nave é salva na galeria de imagens', (await page.locator('#orbitGallery').innerText()).includes('Planta da nave'));
    while (await page.locator('#orbitGallery button').filter({ hasText: 'Apagar foto' }).count()) await page.locator('#orbitGallery button').filter({ hasText: 'Apagar foto' }).first().click();
    await page.waitForFunction(() => { const db=JSON.parse(localStorage.getItem('orbit-local-database-v2'));const p=localStorage.getItem('orbit-local-session-v1');return (db.users[p]?.photos||[]).length===0; });
    check('fotografias e plantas podem ser apagadas da galeria', true);
    await page.locator('[data-module="space"]').click();
    await page.locator('#shieldToggle').waitFor({ state: 'visible' });
    await page.waitForFunction(() => !document.querySelector('#shieldToggle').disabled);
    await page.locator('#shieldToggle').click();
    await page.waitForFunction(() => document.querySelector('#shieldStatus').innerText.includes('ESCUDO ATIVO'));
    check('escudo ativa e atualiza o indicador visual', true);
    const beforeUpgrade = await page.evaluate(() => JSON.parse(localStorage.getItem('orbit-local-database-v2')).users[localStorage.getItem('orbit-local-session-v1')].shieldLevel || 1);
    await page.locator('#shieldUpgrade').click();
    const afterUpgrade = await page.evaluate(() => JSON.parse(localStorage.getItem('orbit-local-database-v2')).users[localStorage.getItem('orbit-local-session-v1')].shieldLevel || 1);
    check('escudo recebe melhoria comprada com créditos', afterUpgrade === beforeUpgrade + 1);
    await page.locator('[data-module="operations"]').click();
    await page.locator('#buyLab').click();
    check('laboratório recebe investimento', await page.evaluate(() => (JSON.parse(localStorage.getItem('orbit-local-database-v2')).users[localStorage.getItem('orbit-local-session-v1')].investments?.lab || 0) === 1));

    await page.locator('[data-module="aviation"]').click();
    await page.waitForFunction(() => document.querySelector('#activityReadout').textContent.includes('Análise de tráfego'));
    await page.locator('#trafficScan').click();
    check('análise de tráfego executa e gera relatório', (await page.locator('#trafficOpsStatus').innerText()).includes('ANÁLISE CONCLUÍDA'));
    await page.locator('#foreignTrack').click();
    check('contato orbital fictício pode ser acompanhado', (await page.locator('#foreignContacts').innerText()).includes('CONTATO ORBITAL'));
    await page.locator('#trafficAlert').click();
    check('alerta de tráfego é registrado', (await page.locator('#trafficOpsStatus').innerText()).includes('ALERTA REGISTRADO'));
    const xpBeforeTraffic = Number((await page.locator('#orbitXP').innerText()).replace(/[^0-9]/g, ''));
    await page.waitForTimeout(66000);
    const xpAfterTraffic = Number((await page.locator('#orbitXP').innerText()).replace(/[^0-9]/g, ''));
    check('tempo no módulo de tráfego concede XP', xpAfterTraffic > xpBeforeTraffic);

    await page.locator('#alertQuietToggle').click();
    await page.locator('[data-module="defense"]').click();
    const radarAngleBefore = await page.locator('#radar').evaluate(el => getComputedStyle(el).getPropertyValue('--angle'));
    await page.waitForTimeout(1400);
    const radarAngleAfter = await page.locator('#radar').evaluate(el => getComputedStyle(el).getPropertyValue('--angle'));
    check('radar mantém varredura contínua', radarAngleBefore !== radarAngleAfter && !(await page.locator('#radarState').innerText()).includes('PAUSADO'));
    await page.locator('#pauseRadar').click();
    check('radar pausa quando solicitado', (await page.locator('#radarState').innerText()).includes('PAUSADO'));
    await page.locator('#pauseRadar').click();
    await page.waitForTimeout(400);
    check('radar retoma após sair da pausa', (await page.locator('#radarState').innerText()).includes('VARREDURA CONTÍNUA'));
    if (await page.locator('#critical').evaluate(el => el.classList.contains('show'))) {
      await page.locator('#incidentActions button').first().click();
      await page.waitForFunction(() => !document.querySelector('#critical').classList.contains('show'));
    }
    await page.locator('#startInvasion').click();
    await page.waitForFunction(() => document.querySelector('#invasionStatus').textContent.includes('FROTA DE 3 NAVES'), null, { timeout: 10000 });
    check('invasão inicia com frota de três naves', true);
    check('invasão mantém o operador em Defesa Planetária', await page.locator('[data-view="defense"]').evaluate(el => el.classList.contains('active')));
    check('alerta de invasão abre com decisões', await page.locator('#critical').evaluate(el => el.classList.contains('show')));
    await page.locator('#incidentActions button').filter({ hasText: 'Ativar escudo planetário' }).click();
    await page.waitForTimeout(6200);
    check('missão de defesa orbital é concluída', await page.locator('#orbitMissions').evaluate(el => el.textContent.includes('Defesa orbital') && el.textContent.includes('CONCLUÍDA')));
    check('decisão de escudo altera o desdobramento da invasão', await page.locator('#invasionStatus').evaluate(el => el.textContent.includes('FROTA') || el.textContent.includes('PILOTO')));
    if (await page.locator('#critical').evaluate(el => el.classList.contains('show'))) await page.locator('#incidentActions button').filter({ hasText: 'RECONHECER DESDOBRAMENTO' }).click();
    await page.waitForFunction(() => !document.querySelector('#critical').classList.contains('show'));
    await page.locator('[data-module="defense"]').click();
    await page.waitForFunction(() => document.querySelector('#state3').textContent.includes('APROXIMANDO') || document.querySelector('#state3').textContent.includes('EM ÓRBITA'), null, { timeout: 15000 });
    check('radar detecta e acompanha a frota alienígena', (await page.locator('#state3').textContent()).includes('APROXIMANDO') || (await page.locator('#state3').textContent()).includes('EM ÓRBITA'));

    await page.locator('[data-module="hangar"]').click();
    await page.locator('#launchStart').click();
    await page.locator('#launchAbort').click();
    check('sequência de lançamento inicia e pode ser abortada', (await page.locator('#launchStatus').innerText()).includes('abortada'));

    await page.evaluate(() => {
      const db = JSON.parse(localStorage.getItem('orbit-local-database-v2'));
      const pilot = localStorage.getItem('orbit-local-session-v1');
      db.users[pilot].xp = (function(){ let n=0; for(let level=1;level<50;level++) n += 100+(level-1)*60; return n; })();
      localStorage.setItem('orbit-local-database-v2', JSON.stringify(db));
      orbitSetUser(pilot);
    });
    const xpAtCap = Number((await page.locator('#orbitXP').innerText()).replace(/[^0-9]/g, ''));
    const coinsAtCap = await page.evaluate(() => JSON.parse(localStorage.getItem('orbit-local-database-v2')).users[localStorage.getItem('orbit-local-session-v1')].coins);
    await page.evaluate(() => awardOrbitXP(6, 'ci_economy'));
    const xpAfterCap = Number((await page.locator('#orbitXP').innerText()).replace(/[^0-9]/g, ''));
    const coinsAfterCap = await page.evaluate(() => JSON.parse(localStorage.getItem('orbit-local-database-v2')).users[localStorage.getItem('orbit-local-session-v1')].coins);
    check('nível 50 encerra a progressão de XP', xpAfterCap === xpAtCap && (await page.locator('#orbitLevel').innerText()) === '50');
    check('atividades passam a render créditos após nível 50', coinsAfterCap > coinsAtCap);
    check('nenhum erro JavaScript não tratado', pageErrors.length === 0);
    await page.locator('#orbitLogout').click();
    await page.locator('#loginGate').waitFor({ state: 'visible' });
    check('sair da conta sempre abre a tela de login', await page.locator('#loginGate').isVisible());
    await page.locator('#gatePilot').fill(pilot);
    await page.locator('#gatePassword').fill('orbit-ci-2026');
    check('entrar é o botão principal de autenticação', await page.locator('#gateLogin').getAttribute('type') === 'submit');
    await page.locator('#gatePassword').press('Enter');
    await page.waitForFunction(() => document.querySelector('#loginGate').classList.contains('authenticated'));
    check('tecla Enter realiza o login', await page.locator('#loginGate').isHidden());
    console.log(report.join('\n'));
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
