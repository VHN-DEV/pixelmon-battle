// Asterra's story tutorial (Sondre 2026-12-18: "a story based tutorial in Asterra. In Asterra, players should be asked if they want to do
// the tutorial or not"). Asked once, at the end of Prof. Alden's welcome on a NEW game; no = the game goes on exactly as before.
// Maren, the Lab Aide (her own sprite on the lab's floor), walks the player through the first day: walking, talking, the menu and
// the Bag, the first battle, a practice match that changes nothing (Sondre 2026-12-18: "It should be a battle that does not affect
// the players adventure"), catching in words (never required), healing and saving. A small hint card in Asterra's panel says the control for the device in use.
// It only reads the overworld (ow.js gives an api) and shows Maren and the card; the save only gets its own flags
// (tut: 1 on / -1 no, tutStep, tutDone), which old files never have, so they never see any of it. Nothing on the server changes.
import * as CTL from '/adventure/controls.js';

const GUIDE = { name: 'Maren', sprite: 'npc_school_kid_f' }; // (the Lab Aide's own look: world.js brackwater_aide)
const S_WALK = 0,
  S_TALK = 1,
  S_MENU = 2,
  S_LAB = 3,
  S_SPAR = 4,
  S_HEAL = 5,
  S_SAVE = 6,
  S_END = 7;
const TITLES = ['Walking', 'Talking', 'The menu', 'Your first partner', 'Practice battle', 'Healing', 'Saving'];

export function createTutorial(A) {
  // A: { save, map, P, sayP, choose, persist, wait, emote, walkPerson, stripOf, addPerson, removePerson, isFree, setBusy, menuOpen,
  //      practice, host, tileOf, T }
  let card = null,
    guide = null,
    run = false,
    lastTile = null,
    walked = 0,
    momSeen = false,
    battleCard = null,
    tipsDone = false,
    healWas = null;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const F = () => A.save?.flags || {};
  const on = () => F().tut === 1 && !F().tutDone;
  const at = () => F().tutStep | 0;
  const setStep = (n) => {
    F().tutStep = n;
    A.persist();
    paint();
  };
  const touch = () => matchMedia('(pointer: coarse)').matches;
  const pad = () => [...(navigator.getGamepads?.() || [])].some(Boolean);
  const key = (a) => CTL.keyName(CTL.bindings()[a]?.[0]);
  const key2 = (a) => {
    const b = CTL.bindings()[a] || [];
    return CTL.keyName(b.find((c) => c && !/^Arrow/.test(c)) || b[0]);
  }; // (W A S D rather than the arrows, said next to them)
  const ctl = {
    walk: () =>
      touch()
        ? 'drag on the screen, or tap where you want to go'
        : pad()
          ? 'the left stick'
          : `${['up', 'left', 'down', 'right'].map(key2).join(' ')} or the arrow keys`,
    a: () => (touch() ? 'tap her' : pad() ? 'press A' : `press ${key('a')} or Enter`),
    menu: () => (touch() ? 'tap ☰ in the corner' : pad() ? 'press Start' : `press ${key('menu')} or Esc`),
  };

  // ---------------------------------------------------------------- the question, at the end of the welcome (ow.js intro)
  async function offer() {
    await A.stage?.('turo', true); // (the Professor asks)
    await A.sayP(
      [
        'One more thing, {player}. My aide Maren knows Brackwater and Route 1 like the back of her hand.',
        'Would you like her to show you around on your first day?',
      ],
      'Prof. Alden',
    );
    const i = await A.choose(
      [
        { label: 'Yes, show me', sub: 'Walking, talking, the menu, a practice battle, healing, saving' },
        { label: 'No thanks', sub: 'I know what to do' },
      ],
      'A guided first day?',
    );
    F().tut = i === 0 ? 1 : -1;
    if (i === 0) F().tutStep = 0;
    A.persist();
    if (i === 0) await A.sayP(['Wonderful! She will find you when you need her.'], 'Prof. Alden');
    return i === 0;
  }

  // ---------------------------------------------------------------- Maren on the map
  async function appear() {
    if (guide) return guide;
    const P = A.P,
      T = A.T;
    A.stripOf(GUIDE.sprite);
    await A.wait(10);
    const side = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ].find(([dx, dy]) => !A.blocked(A.tileOf(P.x) + dx * 2, A.tileOf(P.y) + dy * 2)) || [1, 0];
    const tx = A.tileOf(P.x) + side[0],
      ty = A.tileOf(P.y) + side[1];
    guide = {
      id: 'tut_maren',
      sprite: GUIDE.sprite,
      D: { name: GUIDE.name },
      walk: 'still',
      px: P.x + side[0] * T * 3,
      py: P.y + side[1] * T * 3,
      face: 'left',
      home: [0, 0],
      t: 0,
    };
    A.addPerson(guide);
    await A.walkPerson(guide, tx, ty, 1.6);
    guide.face = side[0] > 0 ? 'left' : side[0] < 0 ? 'right' : side[1] > 0 ? 'up' : 'down';
    A.P.face = { left: 'right', right: 'left', up: 'down', down: 'up' }[guide.face];
    await A.emote(guide, '!', 30);
    return guide;
  }
  async function leave() {
    if (!guide) return;
    const g = guide;
    guide = null;
    try {
      await A.walkPerson(g, A.tileOf(g.px) + 4, A.tileOf(g.py), 1.6);
    } catch {}
    A.removePerson(g);
  }
  const say = (lines) => A.sayP(lines, GUIDE.name);

  // ---------------------------------------------------------------- the hint card (Asterra's panel)
  function paint() {
    if (!on() || at() >= S_END || document.body.dataset.screen !== 'adventure' || A.titling()) {
      card?.remove();
      card = null;
      return;
    }
    if (!card) {
      card = document.createElement('div');
      card.className = 'hl-panel ht-tut';
      card.setAttribute('role', 'status');
      card.innerHTML =
        '<div class="ht-top"><span class="ht-step"></span><b class="hl-gold ht-title"></b><button type="button" class="ht-skip">Skip tutorial</button></div><p class="ht-text"></p>';
      card.querySelector('.ht-skip').onclick = async (e) => {
        e.stopPropagation();
        e.currentTarget.blur();
        if (!A.isFree()) return;
        A.setBusy({ kind: 'wait' });
        const y = (await A.choose([{ label: 'Skip it' }, { label: 'Keep going' }], 'Skip the rest of the tutorial?')) === 0;
        A.setBusy(null);
        if (y) finish(true);
      };
      A.host().append(card);
    }
    const n = at();
    card.querySelector('.ht-step').textContent = `${Math.min(n + 1, 7)}/7`;
    card.querySelector('.ht-title').textContent = TITLES[n] || '';
    card.querySelector('.ht-text').textContent = hint(n);
  }
  function hint(n) {
    const map = A.map?.id;
    if (n === S_WALK) return `Walk around: ${ctl.walk()}. Mom is in the kitchen.`;
    if (n === S_TALK) return `Talk to Mom: walk up to her and ${ctl.a()}.`;
    if (n === S_MENU) return map === 'home' ? 'Head outside: the door is at the bottom of the room.' : `Open the menu: ${ctl.menu()}.`;
    if (n === S_LAB)
      return !A.save?.starter
        ? 'Go to the lab: the building with the teal roof, east of the plaza. Talk to Prof. Alden.'
        : !A.save?.beaten?.rival_1
          ? 'Your rival is waiting by the door. Time for your first battle!'
          : 'Head back outside.';
    if (n === S_SPAR) return 'A practice battle with Maren. Nothing in it counts: no XP, no prize, no damage kept.';
    if (n === S_HEAL) return `Heal your team: open the menu (${ctl.menu()}) and pick Heal party. Free, anywhere.`;
    if (n === S_SAVE) return 'The adventure saves by itself as you play.';
    return '';
  }
  // in a battle (a card over the battle screen): the controls, one line each
  function battleTips() {
    if (battleCard?.isConnected) return;
    const spar = at() === S_SPAR,
      t = touch(),
      pd = pad();
    const tips = [
      ['Auto', 'Your partner moves and attacks by itself.'],
      [
        'Moves',
        t
          ? 'Tap a move to use it. The fill is its cooldown.'
          : pd
            ? 'A B X Y use your moves. The fill is its cooldown.'
            : 'Keys 1 2 3 4 use your moves. The fill is its cooldown.',
      ],
      [
        'Guard',
        t
          ? 'Tap Guard just before a hit lands: much less damage.'
          : pd
            ? 'L3 guards just before a hit lands: much less damage.'
            : 'Shift or G guards just before a hit lands: much less damage.',
      ],
      [
        'Manual',
        t
          ? 'Tap Manual to steer yourself (drag on the arena), then Dodge.'
          : pd
            ? 'View switches to Manual: steer with the stick, RT dodges.'
            : 'T switches to Manual: steer with WASD, Space dodges.',
      ],
      ...(spar ? [['Practice', 'Nothing here counts, so try Guard, Manual and Dodge as much as you like.']] : []),
    ];
    battleCard = document.createElement('div');
    battleCard.className = 'hl-panel ht-tut ht-battle';
    let i = 0;
    const draw = () => {
      const [h, p] = tips[i];
      battleCard.innerHTML = `<div class="ht-top"><span class="ht-step">${i + 1}/${tips.length}</span><b class="hl-gold ht-title"></b><button type="button" class="ht-next">${i < tips.length - 1 ? 'Next' : 'Got it'}</button></div><p class="ht-text"></p>`;
      battleCard.querySelector('.ht-title').textContent = h;
      battleCard.querySelector('.ht-text').textContent = p;
      battleCard.querySelector('.ht-next').onclick = (e) => {
        e.stopPropagation();
        e.currentTarget.blur();
        if (++i >= tips.length) {
          battleCard.remove();
          battleCard = null;
          tipsDone = true;
        } else draw();
      };
    };
    draw();
    document.body.append(battleCard);
  }

  // ---------------------------------------------------------------- what happens next, read every few frames
  async function tick() {
    if (!on() || !A.save) {
      card?.remove();
      card = null;
      battleCard?.remove();
      battleCard = null;
      return;
    }
    const scr = document.body.dataset.screen;
    if (scr === 'battle') {
      card?.remove();
      card = null;
      if (battleCard) {
        const r = document.getElementById('stage')?.getBoundingClientRect();
        if (r?.height) battleCard.style.top = `${Math.round(Math.max(4, r.bottom - battleCard.offsetHeight - 10))}px`;
      }
      if (!tipsDone && (at() === S_LAB || at() === S_SPAR) && document.getElementById('vs')?.hidden !== false) battleTips();
      return;
    } // (once the VS screen is gone)
    if (battleCard) {
      battleCard.remove();
      battleCard = null;
    }
    tipsDone = false;
    if (scr !== 'adventure') return;
    paint();
    const P = A.P,
      n = at(),
      t = P && [A.tileOf(P.x), A.tileOf(P.y)];
    if (t) {
      const k = `${A.map?.id}:${t}`;
      if (k !== lastTile) {
        if (lastTile) walked++;
        lastTile = k;
      }
    }
    const who = document.querySelector('#advText:not([hidden]) .hl-who')?.textContent;
    if (who === 'Mom') momSeen = true;
    if (run) return;
    if (n === S_MENU && F().tutMet && A.menuOpen()) {
      run = 'menu';
      watchMenu();
      return;
    }
    if (!A.isFree()) return;
    if (n < S_LAB && A.save.starter) {
      setStep(S_LAB);
      return;
    } // (straight to the lab without the earlier steps: on from there)
    run = true;
    try {
      if (n === S_WALK && walked >= 3) setStep(S_TALK);
      else if (n === S_TALK && momSeen) setStep(S_MENU);
      else if (n === S_MENU && A.map?.id === 'brackwater' && !F().tutMet) {
        A.setBusy({ kind: 'wait' });
        await appear();
        await say([
          "Hi! You must be {player}. I'm Maren, I help out at the lab.",
          "The Professor asked me to keep an eye on you today. Let's start with your menu.",
        ]);
        F().tutMet = true;
        A.persist();
        A.setBusy(null);
        paint();
      } else if (n === S_LAB && A.save.starter && A.save.beaten?.rival_1 && A.map?.id === 'brackwater') {
        A.setBusy({ kind: 'wait' });
        await appear();
        await say([
          'You and your partner already look like a team!',
          "How about a practice battle with me? It's only practice: no XP, no prize, and your team comes out exactly as it went in.",
        ]);
        setStep(S_SPAR);
        await spar();
      } else if (n === S_SPAR) {
        A.setBusy({ kind: 'wait' });
        await appear();
        await say(['Ready for our practice battle? Nothing in it counts.']);
        await spar();
      } else if (n === S_HEAL) {
        const hp = (A.save.party || []).map((p) => +p.hp || 0);
        if (healWas == null) {
          healWas = hp;
          if (hp.every((h) => h >= 1)) {
            A.setBusy({ kind: 'wait' });
            await appear();
            await say([
              'Your team is fighting fit right now.',
              "When they get tired: open the menu and pick Heal party. It's free and works anywhere outside a battle.",
              'Your bed at home and the healing houses in towns do the same.',
            ]);
            await leave();
            setStep(S_SAVE);
            A.setBusy(null);
          }
        } else if (hp.every((h) => h >= 1)) {
          A.setBusy({ kind: 'wait' });
          await appear();
          await say([
            'Good as new! Heal party is free and works anywhere outside a battle.',
            'Your bed at home and the healing houses in towns heal too.',
          ]);
          await leave();
          setStep(S_SAVE);
          A.setBusy(null);
        }
      } else if (n === S_SAVE) {
        A.setBusy({ kind: 'wait' });
        await appear();
        await say([
          'Last thing: the adventure saves your journey by itself as you play. No need to do anything.',
          "When you come back, pick your file on the title screen and you'll be right here.",
          "That's everything I can teach you. The road north leads to Corriden. Good luck, {player}!",
        ]);
        await leave();
        finish(false);
        A.setBusy(null);
      }
    } finally {
      if (run === true) run = false;
    }
  }
  // the practice match (step 5): run by the page alone, so the save stays exactly as it was; then catching, in words only
  async function spar() {
    A.setBusy(null);
    const r = await A.practice();
    if (r) {
      while (document.body.dataset.screen !== 'adventure' || !A.isFree()) await sleep(150);
      A.setBusy({ kind: 'wait' });
      await appear();
      await say([
        r.won ? "Nicely done! You're a natural." : "Good try! That's what practice is for.",
        'Your team is just as it was before: nothing in a practice battle counts.',
      ]);
    } else {
      A.setBusy({ kind: 'wait' });
      await appear();
    }
    await say([
      'One more thing: wild Pokémon hide in tall grass, and you can catch them.',
      'In a wild battle, weaken one first, then press Ball to throw. The weaker it is, the easier the catch.',
      "You have a few Balls in your Bag. Catch whenever you like, it's up to you!",
    ]);
    await leave();
    healWas = null;
    setStep(S_HEAL);
    A.setBusy(null);
  }
  // the menu is open (step 3): once it closes, Maren says what was in it, then sends the player to the lab
  function watchMenu() {
    const f = async () => {
      if (A.menuOpen()) {
        setTimeout(f, 200);
        return;
      }
      A.setBusy({ kind: 'wait' });
      await say([
        "That's it! Pokémon shows your team, Bag holds your items, and Heal party patches everyone up.",
        'The Town Map from your mom is in there too: it shows where you are.',
        'Now, the Professor is waiting at the lab: the teal roof to the east. See you after!',
      ]);
      await leave();
      setStep(S_LAB);
      A.setBusy(null);
      run = false;
    };
    setTimeout(f, 200);
  }
  function finish(skipped) {
    F().tutDone = true;
    F().tutStep = S_END;
    A.persist();
    card?.remove();
    card = null;
    battleCard?.remove();
    battleCard = null;
    if (guide) {
      A.removePerson(guide);
      guide = null;
    }
    if (skipped) A.toast?.('Tutorial skipped. Have a great journey!');
  }
  setInterval(() => {
    tick().catch(() => {
      run = false;
    });
  }, 150);
  addStyle();
  return { offer, active: on };
}

function addStyle() {
  if (document.getElementById('htStyle')) return;
  const s = document.createElement('style');
  s.id = 'htStyle';
  s.textContent = `
.ht-tut{position:absolute;left:50%;top:64px;transform:translateX(-50%);z-index:40;width:min(520px,calc(100% - 24px));box-sizing:border-box;padding:8px 14px 9px;color:#fff;font:15px/1.4 Nunito,system-ui,sans-serif;pointer-events:auto}
.ht-battle{position:fixed;top:auto;z-index:70}
.ht-top{display:flex;align-items:center;gap:10px}.ht-title{font:900 19px Nunito,system-ui,sans-serif}
.ht-step{font-size:12px;opacity:.75;font-weight:800}
.ht-tut button.ht-skip,.ht-tut button.ht-next{margin-left:auto;background:#232a4d;border:2px solid #5b68a3;border-radius:0;color:#fff;font:800 12px Nunito,system-ui,sans-serif;font-style:normal;text-transform:none;letter-spacing:0;padding:3px 10px;min-height:0;min-width:0;clip-path:none;box-shadow:none;transform:none;cursor:pointer}
.ht-tut button.ht-next{border-color:#d6f531;color:#d6f531}
.ht-text{margin:3px 0 0}
#adventure.hl-inmenu .ht-tut{display:none}
@media (max-height:520px){.ht-tut{top:52px;font-size:13px;padding:5px 10px 6px;width:min(460px,calc(100% - 200px))}.ht-title{font-size:16px}}
`;
  document.head.append(s);
}
