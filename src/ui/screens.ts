import type { BestRunStats, GameSettings, UpgradeId, WorldState } from '../game/types';
import { getUpgradeLevel } from '../game/upgrades';

export interface ScreenCallbacks {
  onStartGame: () => void;
  onResume: () => void;
  onRestart: () => void;
  onReturnTitle: () => void;
  onPickUpgrade: (id: UpgradeId) => void;
  onContinueEndless: () => void;
  onUpdateSettings: (next: GameSettings) => void;
}

export class ScreenManager {
  private lastScreenKey = '';

  constructor(
    private readonly container: HTMLElement,
    private readonly canvas: HTMLCanvasElement,
    private readonly callbacks: ScreenCallbacks,
  ) {
    window.addEventListener('keydown', this.onKeyShortcut);
  }

  private currentUpgradeIds: UpgradeId[] = [];

  private onKeyShortcut = (e: KeyboardEvent): void => {
    if (this.currentUpgradeIds.length === 0) return;
    if (e.code === 'Digit1' && this.currentUpgradeIds[0]) {
      this.callbacks.onPickUpgrade(this.currentUpgradeIds[0]);
    } else if (e.code === 'Digit2' && this.currentUpgradeIds[1]) {
      this.callbacks.onPickUpgrade(this.currentUpgradeIds[1]);
    } else if (e.code === 'Digit3' && this.currentUpgradeIds[2]) {
      this.callbacks.onPickUpgrade(this.currentUpgradeIds[2]);
    }
  };

  sync(world: WorldState, settings: GameSettings, best: BestRunStats): void {
    const key =
      world.screen === 'upgrade'
        ? `upgrade:${world.wave.waveNumber}:${world.pendingUpgrades.map((u) => u.id).join(',')}`
        : `${world.screen}:${world.wave.waveNumber}:${best.highScore}:${settings.muted}`;

    this.canvas.classList.toggle('show-cursor', world.screen !== 'playing');

    if (world.screen === 'playing') {
      if (this.lastScreenKey !== 'playing') {
        this.container.innerHTML = '';
        this.currentUpgradeIds = [];
        this.lastScreenKey = 'playing';
      }
      return;
    }

    if (key === this.lastScreenKey) return;
    this.lastScreenKey = key;
    this.currentUpgradeIds = [];

    switch (world.screen) {
      case 'title':
        this.renderTitle(best);
        break;
      case 'upgrade':
        this.renderUpgradeDraft(world);
        break;
      case 'paused':
        this.renderPause(settings);
        break;
      case 'victory':
        this.renderVictory(world, best);
        break;
      case 'gameover':
        this.renderGameOver(world, best);
        break;
    }
  }

  forceRefresh(): void {
    this.lastScreenKey = '';
  }

  private renderTitle(best: BestRunStats): void {
    this.container.innerHTML = `
      <div class="modal-backdrop">
        <div class="comic-panel">
          <div class="title-hero">
            <div class="timmy-spotlight">
              <img src="./assets/timmy.png" alt="Timmy playing guitar" />
            </div>
            <div class="title-text">
              <div class="game-kicker">MUSICAL 2D ARENA ROGUELITE</div>
              <h1 class="game-title">TIMMY'S JAM ARENA</h1>
              <p class="game-subtitle">
                Shred musical notes across a dark stage! Survive 10 escalating waves against
                <strong>The Headphone Monster</strong> (Waves 1–5) and the furious
                <strong>Angry Old Lady</strong> (Waves 6–10), then push into Endless Mode.
              </p>
            </div>
          </div>

          <div class="controls-grid">
            <div class="control-chip"><strong>WASD / ARROWS</strong>Move Timmy</div>
            <div class="control-chip"><strong>MOUSE + LMB</strong>Aim &amp; Shoot Notes</div>
            <div class="control-chip"><strong>SPACE / SHIFT</strong>Dash (i-frames)</div>
            <div class="control-chip"><strong>RMB / Q</strong>Power Chord Special</div>
          </div>

          <div class="stats-strip">
            <span>HIGH SCORE: <strong>${best.highScore.toLocaleString()}</strong></span>
            <span>HIGHEST WAVE: <strong>${best.highestWave}</strong></span>
            <span>VICTORIES: <strong>${best.victories}</strong></span>
          </div>

          <div class="btn-row">
            <button id="btn-play" class="comic-btn">PLAY JAM</button>
          </div>
        </div>
      </div>
    `;

    this.container.querySelector('#btn-play')?.addEventListener('click', () => {
      this.callbacks.onStartGame();
    });
  }

  private renderUpgradeDraft(world: WorldState): void {
    this.currentUpgradeIds = world.pendingUpgrades.map((u) => u.id);

    const cardsHtml = world.pendingUpgrades
      .map((u, idx) => {
        const cur = getUpgradeLevel(world.player, u.id);
        const next = cur + 1;
        return `
          <button
            class="upgrade-card"
            data-upgrade-id="${u.id}"
            style="--card-accent: ${u.accentColor}"
          >
            <div class="card-top">
              <span class="card-tag">${u.shortTag}</span>
              <span class="card-key">KEY [${idx + 1}]</span>
            </div>
            <div class="card-icon">${u.icon}</div>
            <div class="card-title">${u.name}</div>
            <div class="card-rank">${cur === 0 ? 'NEW' : `RANK ${cur} → ${next}`} / ${u.maxLevel}</div>
            <div class="card-desc">${u.description(next)}</div>
          </button>
        `;
      })
      .join('');

    this.container.innerHTML = `
      <div class="modal-backdrop">
        <div class="comic-panel">
          <div class="game-kicker">WAVE ${world.wave.waveNumber} CLEARED!</div>
          <h2 class="game-title" style="font-size: 34px;">PICK YOUR ENCORE UPGRADE</h2>
          <p class="game-subtitle">
            Evolve Timmy's guitar or layer new instruments before Wave ${world.wave.waveNumber + 1} begins.
          </p>
          <div class="upgrade-grid">${cardsHtml}</div>
        </div>
      </div>
    `;

    this.container.querySelectorAll<HTMLButtonElement>('.upgrade-card').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.upgradeId as UpgradeId | undefined;
        if (id) this.callbacks.onPickUpgrade(id);
      });
    });
  }

  private renderPause(settings: GameSettings): void {
    this.container.innerHTML = `
      <div class="modal-backdrop">
        <div class="comic-panel" style="max-width: 560px;">
          <div class="game-kicker">SOUNDCHECK PAUSED</div>
          <h2 class="game-title" style="font-size: 34px;">STAGE SETTINGS</h2>

          <div class="settings-list">
            <label class="setting-row">
              <span>Master Volume</span>
              <input id="set-master" type="range" min="0" max="1" step="0.05" value="${settings.masterVolume}" />
            </label>
            <label class="setting-row">
              <span>Groove Music</span>
              <input id="set-music" type="range" min="0" max="1" step="0.05" value="${settings.musicVolume}" />
            </label>
            <label class="setting-row">
              <span>Instrument SFX</span>
              <input id="set-sfx" type="range" min="0" max="1" step="0.05" value="${settings.sfxVolume}" />
            </label>
            <label class="setting-row">
              <span>Screen Shake</span>
              <input id="set-shake" type="range" min="0" max="1" step="0.1" value="${settings.screenShake}" />
            </label>
            <label class="setting-row">
              <span>Mute All Audio</span>
              <input id="set-muted" type="checkbox" ${settings.muted ? 'checked' : ''} />
            </label>
            <label class="setting-row">
              <span>Show On-Beat Foot Ring</span>
              <input id="set-beat-ring" type="checkbox" ${settings.showBeatRing ? 'checked' : ''} />
            </label>
          </div>

          <div class="btn-row">
            <button id="btn-resume" class="comic-btn">RESUME</button>
            <button id="btn-restart" class="comic-btn secondary">RESTART RUN</button>
            <button id="btn-title" class="comic-btn secondary">TITLE</button>
          </div>
        </div>
      </div>
    `;

    const bindSettings = () => {
      const master = parseFloat(
        (this.container.querySelector('#set-master') as HTMLInputElement).value,
      );
      const music = parseFloat(
        (this.container.querySelector('#set-music') as HTMLInputElement).value,
      );
      const sfx = parseFloat(
        (this.container.querySelector('#set-sfx') as HTMLInputElement).value,
      );
      const shake = parseFloat(
        (this.container.querySelector('#set-shake') as HTMLInputElement).value,
      );
      const muted = (this.container.querySelector('#set-muted') as HTMLInputElement).checked;
      const showBeatRing = (
        this.container.querySelector('#set-beat-ring') as HTMLInputElement
      ).checked;

      this.callbacks.onUpdateSettings({
        masterVolume: master,
        musicVolume: music,
        sfxVolume: sfx,
        screenShake: shake,
        muted,
        showBeatRing,
      });
    };

    this.container
      .querySelectorAll('input')
      .forEach((el) => el.addEventListener('input', bindSettings));

    this.container
      .querySelector('#btn-resume')
      ?.addEventListener('click', () => this.callbacks.onResume());
    this.container
      .querySelector('#btn-restart')
      ?.addEventListener('click', () => this.callbacks.onRestart());
    this.container
      .querySelector('#btn-title')
      ?.addEventListener('click', () => this.callbacks.onReturnTitle());
  }

  private renderVictory(world: WorldState, best: BestRunStats): void {
    this.container.innerHTML = `
      <div class="modal-backdrop">
        <div class="comic-panel">
          <div class="game-kicker">10-WAVE GIG CONQUERED!</div>
          <h1 class="game-title">TIMMY ROCKS THE HOUSE!</h1>
          <p class="game-subtitle">
            You out-shredded the Headphone Monster AND silenced the Angry Old Lady!
            Ready to push your build into Endless Encore Mode?
          </p>

          <div class="summary-grid">
            <div class="summary-box">
              <div class="label">SCORE</div>
              <div class="value" style="color: #ffd54a;">${world.runStats.score.toLocaleString()}</div>
            </div>
            <div class="summary-box">
              <div class="label">BOSSES BEAT</div>
              <div class="value">${world.runStats.bossesDefeated}</div>
            </div>
            <div class="summary-box">
              <div class="label">ON-BEAT HITS</div>
              <div class="value" style="color: #32f5ff;">${world.runStats.onBeatHits}</div>
            </div>
            <div class="summary-box">
              <div class="label">BEST SCORE</div>
              <div class="value">${best.highScore.toLocaleString()}</div>
            </div>
          </div>

          <div class="btn-row">
            <button id="btn-endless" class="comic-btn magenta">KEEP JAMMING (ENDLESS)</button>
            <button id="btn-again" class="comic-btn gold">PLAY AGAIN</button>
            <button id="btn-title" class="comic-btn secondary">TITLE</button>
          </div>
        </div>
      </div>
    `;

    this.container
      .querySelector('#btn-endless')
      ?.addEventListener('click', () => this.callbacks.onContinueEndless());
    this.container
      .querySelector('#btn-again')
      ?.addEventListener('click', () => this.callbacks.onRestart());
    this.container
      .querySelector('#btn-title')
      ?.addEventListener('click', () => this.callbacks.onReturnTitle());
  }

  private renderGameOver(world: WorldState, best: BestRunStats): void {
    this.container.innerHTML = `
      <div class="modal-backdrop">
        <div class="comic-panel">
          <div class="game-kicker" style="color: #ff4d6d;">GIG INTERRUPTED</div>
          <h1 class="game-title">AMP BLOWN ON WAVE ${world.wave.waveNumber}</h1>
          <p class="game-subtitle">
            Timmy's ears are ringing — grab the guitar and jump back on stage!
          </p>

          <div class="summary-grid">
            <div class="summary-box">
              <div class="label">FINAL SCORE</div>
              <div class="value" style="color: #ffd54a;">${world.runStats.score.toLocaleString()}</div>
            </div>
            <div class="summary-box">
              <div class="label">FOES DEFEATED</div>
              <div class="value">${world.runStats.enemiesDefeated}</div>
            </div>
            <div class="summary-box">
              <div class="label">ON-BEAT HITS</div>
              <div class="value" style="color: #32f5ff;">${world.runStats.onBeatHits}</div>
            </div>
            <div class="summary-box">
              <div class="label">HIGH SCORE</div>
              <div class="value">${best.highScore.toLocaleString()}</div>
            </div>
          </div>

          <div class="btn-row">
            <button id="btn-again" class="comic-btn">SHRED AGAIN</button>
            <button id="btn-title" class="comic-btn secondary">TITLE</button>
          </div>
        </div>
      </div>
    `;

    this.container
      .querySelector('#btn-again')
      ?.addEventListener('click', () => this.callbacks.onRestart());
    this.container
      .querySelector('#btn-title')
      ?.addEventListener('click', () => this.callbacks.onReturnTitle());
  }

  destroy(): void {
    window.removeEventListener('keydown', this.onKeyShortcut);
  }
}
