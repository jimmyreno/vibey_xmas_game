export interface Vec2 {
  x: number;
  y: number;
}

export type GameScreen =
  | 'title'
  | 'playing'
  | 'paused'
  | 'upgrade'
  | 'victory'
  | 'gameover';

export type WavePhase = 'skirmish' | 'boss_intro' | 'boss_fight' | 'cleared';

export type EnemyKind =
  | 'static_gremlin'
  | 'earplug_drone'
  | 'metronome_sniper'
  | 'feedback_charger'
  | 'hush_phantom'
  | 'broken_record'
  | 'complaint_drone'
  | 'sub_bruiser'
  | 'boss_headphone'
  | 'boss_old_lady';

export type UpgradeCategory = 'guitar' | 'instrument' | 'stagecraft';
export type UpgradeRarity = 'common' | 'rare' | 'epic';

export type UpgradeId =
  | 'power_triad'
  | 'overdrive_amp'
  | 'reverb_chamber'
  | 'double_time_shred'
  | 'piercing_solo'
  | 'golden_pick'
  | 'kick_drum'
  | 'brass_trumpet'
  | 'brass_fanfare'
  | 'bassline_orbs'
  | 'crash_cymbal'
  | 'keytar_arc'
  | 'soundcheck'
  | 'stage_dive'
  | 'encore_shield'
  | 'pocket_groove';

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  category: UpgradeCategory;
  rarity: UpgradeRarity;
  maxLevel: number;
  icon: string;
  accentColor: string;
  shortTag: string;
  description: (nextLevel: number) => string;
}

export interface PlayerStats {
  maxHp: number;
  moveSpeed: number;
  fireRate: number; // shots per second
  damage: number;
  projectileSpeed: number;
  extraNotes: number; // spread pairs / extra notes
  pierce: number;
  bounces: number;
  distortionDps: number;
  onBeatBonusMult: number;
  beatWindowBonusMs: number;
  dashCooldown: number;
  specialCooldown: number;
  // Layered instrument levels (0 = not unlocked)
  kickDrumLevel: number;
  brassTrumpetLevel: number;
  basslineOrbsLevel: number;
  crashCymbalLevel: number;
  keytarArcLevel: number;
  encoreShieldMax: number;
}

export interface Player {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  aimAngle: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  shieldCharges: number;
  dashTimer: number;
  dashDuration: number;
  dashCooldownTimer: number;
  dashDirX: number;
  dashDirY: number;
  invulnTimer: number;
  fireCooldown: number;
  specialCooldownTimer: number;
  shotCounter: number;
  hitFlashTimer: number;
  strumRecoil: number;
  walkCycle: number;
  silenceSlowTimer: number;
  orbitAngle: number;
  onBeatStreak: number;
  stats: PlayerStats;
  upgrades: Partial<Record<UpgradeId, number>>;
}

export interface Pillar {
  id: number;
  x: number; // center x
  y: number; // center y
  w: number;
  h: number;
  destructible: boolean;
  hp: number;
  maxHp: number;
  hitFlashTimer: number;
  kind: 'truss' | 'pa_stack' | 'combo_amp' | 'monitor';
  accentColor: string;
}

export interface FloorHazard {
  id: number;
  kind: 'static_puddle' | 'silence_zone' | 'quake_ring' | 'spotlight_burn';
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  telegraphDuration: number;
  activeDuration: number;
  elapsed: number;
  damage: number;
  color: string;
  label?: string;
  hasTriggeredHit?: boolean;
}

export interface Projectile {
  id: number;
  owner: 'player' | 'enemy';
  kind:
    | 'guitar_note'
    | 'trumpet_wave'
    | 'cymbal_boomerang'
    | 'power_chord'
    | 'enemy_pellet'
    | 'sniper_bolt'
    | 'soundwave_orb'
    | 'cane_shockwave'
    | 'cane_boomerang';
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  color: string;
  glowColor: string;
  life: number;
  maxLife: number;
  pierceLeft: number;
  bouncesLeft: number;
  hitEntityIds: number[];
  onBeat: boolean;
  distortionDps: number;
  noteGlyph?: 'eighth' | 'beamed' | 'sharp' | 'treble';
  rotation: number;
  spinSpeed: number;
  returnOwnerId?: number;
  returning?: boolean;
}

export interface Enemy {
  id: number;
  kind: EnemyKind;
  isBoss: boolean;
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  speed: number;
  contactDamage: number;
  scoreValue: number;
  color: string;
  accentColor: string;
  hitFlashTimer: number;
  distortionTimer: number;
  distortionDps: number;
  facing: 1 | -1;
  animTime: number;
  // AI state
  aiTimer: number;
  aiPhase: number;
  attackCooldown: number;
  secondaryCooldown: number;
  tertiaryCooldown: number;
  state: 'chase' | 'telegraph' | 'charge' | 'recover' | 'spin' | 'sweep';
  targetX: number;
  targetY: number;
  enraged: boolean;
  waveTier: number; // 1..5 for headphone, 1..5 for old lady, 6+ for endless
  calloutCooldown: number;
  spotlightPhase: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  shape: 'circle' | 'spark' | 'ring' | 'note' | 'square';
  rotation?: number;
  spin?: number;
  ringExpandRate?: number;
}

export interface LightningArc {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  scale: number;
  life: number;
  maxLife: number;
  bold?: boolean;
}

export interface ComicCallout {
  entityId: number;
  x: number;
  y: number;
  text: string;
  life: number;
  maxLife: number;
  enraged?: boolean;
}

export interface GameSettings {
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
  screenShake: number; // 0 to 1
  showBeatRing: boolean;
}

export interface BestRunStats {
  highScore: number;
  highestWave: number;
  victories: number;
  totalRuns: number;
  bestEndlessWave: number;
}

export interface RunStats {
  score: number;
  enemiesDefeated: number;
  bossesDefeated: number;
  onBeatHits: number;
  damageDealt: number;
  elapsedSeconds: number;
}

export interface WaveState {
  waveNumber: number;
  endless: boolean;
  phase: WavePhase;
  minionsRemainingToSpawn: number;
  spawnTimer: number;
  phaseTimer: number;
  bossAnnouncement: string;
  bossSubtitle: string;
  bpm: number;
}

export interface WorldState {
  time: number;
  screen: GameScreen;
  nextEntityId: number;
  player: Player;
  enemies: Enemy[];
  projectiles: Projectile[];
  pillars: Pillar[];
  hazards: FloorHazard[];
  particles: Particle[];
  lightningArcs: LightningArc[];
  floatingTexts: FloatingText[];
  callouts: ComicCallout[];
  wave: WaveState;
  runStats: RunStats;
  pendingUpgrades: UpgradeDef[];
  beatPulse: number; // 0..1 visual pulse decaying each beat
  onBeatFlash: number; // 0..1 flash when player hits on beat
  hitStopTimer: number;
  comboCount: number;
  comboTimer: number;
}
