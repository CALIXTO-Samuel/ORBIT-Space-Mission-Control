const { chromium } = require('playwright');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--enable-webgl', '--use-gl=angle', '--use-angle=swiftshader'] });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  const base = process.env.ORBIT_TEST_URL || 'http://127.0.0.1:4173/';
  const report = [];
  const check = (name, condition) => { assert.ok(condition, name); report.push('PASS ' + name); };
  try {
    await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.locator('#loginGate').waitFor({ state: 'visible', timeout: 20000 });
    check('tela inicial de login aparece', await page.locator('#loginGate').isVisible());

    const pilot = 'CI' + Date.now().toString().slice(-8);
    await page.locator('#gatePilot').fill(pilot);
    await page.locator('#gatePassword').fill('orbit-ci-2026');
    await page.locator('#gateSignup').click();
    await page.waitForFunction(() => !document.querySelector('#loginGate').classList.contains('show'));
    check('criação de perfil libera a central', await page.locator('#loginGate').isHidden());
    check('sessão é gravada localmente', !!(await page.evaluate(() => localStorage.getItem('orbit-local-session-v1'))));
    await page.locator('[data-module="hangar"]').click();

    await page.locator('#saveShip').click();
    await page.locator('#savedShips button').filter({ hasText: 'Apagar' }).waitFor({ state: 'visible' });
    check('nave é salva e aparece no hangar', (await page.locator('#savedShips').innerText()).includes('Carregar'));
    check('missões diárias aparecem no hangar', await page.locator('#orbitMissions').innerText().then(v => v.includes('Engenheiro iniciante')));
    check('missão de construção foi concluída', await page.locator('#orbitMissions').innerText().then(v => v.includes('CONCLUÍDA')));

    await page.locator('#savedShips button').filter({ hasText: 'Apagar' }).click();
    await page.waitForFunction(() => !document.querySelector('#savedShips').innerText.includes('Carregar'));
    check('nave salva pode ser apagada', (await page.locator('#savedShips').innerText()).includes('Nenhuma nave salva'));

    await page.locator('#saveShip').click();
    await page.locator('#savedShips button').filter({ hasText: 'Apagar' }).waitFor({ state: 'visible' });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !document.querySelector('#loginGate').classList.contains('show'), null, { timeout: 15000 });
    check('sessão permanece após atualizar a página', await page.locator('#loginGate').isHidden());
    check('nave salva permanece após atualizar a página', (await page.locator('#savedShips').innerText()).includes('Carregar'));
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
    check('ranking do jogo de desvio recebe pontuação', (await page.locator('#dodgeLeaderboard').innerText()).includes(pilot));

    const xpBeforeTiming = Number((await page.locator('#orbitXP').innerText()).replace(/[^0-9]/g, ''));
    await page.locator('#timingStart').click();
    await page.waitForTimeout(250);
    await page.locator('#timingStop').click();
    await page.waitForTimeout(300);
    const xpAfterTiming = Number((await page.locator('#orbitXP').innerText()).replace(/[^0-9]/g, ''));
    check('desafio de janela concede XP', xpAfterTiming > xpBeforeTiming);
    check('ranking do desafio recebe pontuação', (await page.locator('#timingLeaderboard').innerText()).includes(pilot));
    await page.locator('#quizStart').click();
    for (let i = 0; i < 5; i++) {
      await page.locator('#quizAnswers button').first().click();
      if (i < 4) await page.waitForTimeout(500);
    }
    await page.waitForFunction(() => document.querySelector('#quizStatus').innerText.includes('Pontuação:'));
    check('quiz de exploração conclui rodada', (await page.locator('#quizStatus').innerText()).includes('Pontuação:'));
    check('ranking do quiz recebe pontuação', (await page.locator('#quizLeaderboard').innerText()).includes(pilot));
    await page.locator('#memoryStart').click();
    await page.waitForFunction(() => document.querySelector('#memoryStatus').innerText.includes('Observe a sequência'));
    check('memória orbital inicia sequência', (await page.locator('#memoryStatus').innerText()).includes('Observe a sequência'));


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
    await page.locator('#shieldToggle').waitFor({ state: 'visible' });
    await page.waitForFunction(() => !document.querySelector('#shieldToggle').disabled);
    await page.locator('#shieldToggle').click();
    await page.waitForFunction(() => document.querySelector('#shieldStatus').innerText.includes('ESCUDO ATIVO'));
    check('escudo ativa e atualiza o indicador visual', true);

    await page.locator('[data-module="aviation"]').click();
    await page.waitForFunction(() => document.querySelector('#activityReadout').innerText.includes('Análise de tráfego'));
    const xpBeforeTraffic = Number((await page.locator('#orbitXP').innerText()).replace(/[^0-9]/g, ''));
    await page.waitForTimeout(66000);
    const xpAfterTraffic = Number((await page.locator('#orbitXP').innerText()).replace(/[^0-9]/g, ''));
    check('tempo no módulo de tráfego concede XP', xpAfterTraffic > xpBeforeTraffic);

    await page.locator('[data-module="hangar"]').click();
    await page.locator('#launchStart').click();
    await page.locator('#launchAbort').click();
    check('sequência de lançamento inicia e pode ser abortada', (await page.locator('#launchStatus').innerText()).includes('abortada'));

    check('nenhum erro JavaScript não tratado', pageErrors.length === 0);
    console.log(report.join('\n'));
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
