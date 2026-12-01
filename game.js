'use strict';

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const W = 800;
const H = 600;

// ── Input ─────────────────────────────────────────────────────────────────────
const keys = {};
const justPressed = {};

window.addEventListener('keydown', e => {
  justPressed[e.code] = !keys[e.code];
  keys[e.code] = true;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code))
    e.preventDefault();
});
window.addEventListener('keyup', e => { keys[e.code] = false; });

function pressed(code) {
  const val = justPressed[code];
  justPressed[code] = false;
  return val;
}

// ── Utils ─────────────────────────────────────────────────────────────────────
const wrap  = (v, max) => ((v % max) + max) % max;
const dist  = (a, b)   => Math.hypot(a.x - b.x, a.y - b.y);
const rand  = (min, max) => min + Math.random() * (max - min);
const randInt = (min, max) => Math.floor(rand(min, max + 1));

// ── Bullet ────────────────────────────────────────────────────────────────────
class Bullet {
  constructor(x, y, angle) {
    this.x = x;
    this.y = y;
    const SPEED = 520;
    this.vx = Math.cos(angle) * SPEED;
    this.vy = Math.sin(angle) * SPEED;
    this.ttl  = 1.1;
    this.radius = 2;
    this.dead = false;
  }

  update(dt) {
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  draw() {
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ── Asteroid ──────────────────────────────────────────────────────────────────
const RADII  = [0, 16, 30, 50];   // por tamaño 1, 2, 3
const SPEEDS = [0, 85, 55, 32];   // velocidad base por tamaño
const POINTS = [0, 100, 50, 20];  // puntos por tamaño

// Estrella fugaz: variante dorada, rápida y efímera que puntúa alto
const FUGAZ_SPEED  = 350;          // px/s (~4× el asteroide más rápido)
const FUGAZ_TTL    = 6;            // s en pantalla antes de desvanecerse
const FUGAZ_POINTS = 250;          // puntos por destruirla
const FUGAZ_COLOR  = '255,215,0';  // dorado, para partículas y explosiones

class Asteroid {
  // `fugaz` marca la variante estrella fugaz; `angle` permite fijar su
  // dirección de entrada (por defecto aleatoria, como los asteroides normales)
  constructor(x, y, size = 3, fugaz = false, angle = rand(0, Math.PI * 2)) {
    this.x    = x;
    this.y    = y;
    this.size = size;
    this.fugaz = fugaz;
    this.radius = fugaz ? 12 : RADII[size];
    this.dead = false;
    this.ttl = fugaz ? FUGAZ_TTL : Infinity;   // vida de la estrella fugaz (s)

    const speed = fugaz ? FUGAZ_SPEED + rand(-30, 30) : SPEEDS[size] + rand(-15, 15);
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.rotSpeed = rand(-1.2, 1.2);
    this.rot = rand(0, Math.PI * 2);

    // Polígono irregular
    const n = randInt(8, 13);
    this.verts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const r = this.radius * rand(0.6, 1.0);
      this.verts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
  }

  update(dt) {
    if (this.dead) return;
    this.x   = wrap(this.x + this.vx * dt, W);
    this.y   = wrap(this.y + this.vy * dt, H);
    this.rot += this.rotSpeed * dt;

    // La estrella fugaz se desvanece al agotar su tiempo de vida
    if (this.fugaz) {
      this.ttl -= dt;
      if (this.ttl <= 0) {
        this.dead = true;
        explode(this.x, this.y, 5, FUGAZ_COLOR);
      } else if (Math.random() < 0.5) {
        // Estela dorada: partículas que la veloz estrella deja atrás
        particles.push(new Particle(this.x, this.y, FUGAZ_COLOR));
      }
    }
  }

  split() {
    // La estrella fugaz se destruye de un solo golpe, sin dividirse
    if (this.fugaz || this.size <= 1) return [];
    return [
      new Asteroid(this.x, this.y, this.size - 1),
      new Asteroid(this.x, this.y, this.size - 1),
    ];
  }

  draw() {
    // Parpadeo antes de desvanecerse (mismo patrón que el power-up)
    if (this.fugaz && this.ttl < 2 && Math.floor(this.ttl * 8) % 2 === 0) return;

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rot);
    // Dorado para la estrella fugaz
    ctx.strokeStyle = this.fugaz ? '#ffd700' : '#fff';
    ctx.lineWidth   = 1.5;
    ctx.lineJoin    = 'round';
    ctx.beginPath();
    ctx.moveTo(this.verts[0][0], this.verts[0][1]);
    for (let i = 1; i < this.verts.length; i++)
      ctx.lineTo(this.verts[i][0], this.verts[i][1]);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }
}

// ── Skins ─────────────────────────────────────────────────────────────────────
// Apariencias de la nave: cada skin define nombre, color de trazo y polígono
// de la silueta (coordenadas locales, nariz hacia +x). Todas mantienen el
// mismo rango de tamaño que la clásica para que la colisión (radius 12)
// siga siendo coherente.
const SKINS = [
  { nombre: 'CLÁSICA', color: '#fff',     verts: [[20, 0], [-12, -9], [-7, 0], [-12, 9]] },
  { nombre: 'CAZA',    color: '#ff9f1c', verts: [[19, 0], [-4, -3], [-14, -10], [-8, 0], [-14, 10], [-4, 3]] },
  { nombre: 'NEÓN',    color: '#39ff14', verts: [[22, 0], [-10, -5], [-4, 0], [-10, 5]] },
  { nombre: 'TITÁN',   color: '#ff4d4d', verts: [[16, 0], [-2, -10], [-12, -10], [-6, 0], [-12, 10], [-2, 10]] },
];

const SKIN_KEY = 'asteroids-skin';   // clave de localStorage

// Traza el polígono de una silueta (asume el transform ya aplicado)
function trazarPoligono(verts) {
  ctx.beginPath();
  ctx.moveTo(verts[0][0], verts[0][1]);
  for (let i = 1; i < verts.length; i++)
    ctx.lineTo(verts[i][0], verts[i][1]);
  ctx.closePath();
}

// Lee la skin guardada en localStorage; si falta o es inválida, CLÁSICA (0)
function cargarSkin() {
  try {
    const i = Number(localStorage.getItem(SKIN_KEY));
    return Number.isInteger(i) && i >= 0 && i < SKINS.length ? i : 0;
  } catch {
    return 0;   // storage bloqueado (p. ej., file:// en algunos navegadores)
  }
}

let skinIndex      = cargarSkin();
let skinLabelTimer = 0;   // aviso "SKIN: X" visible en el HUD (s)

function cycleSkin() {
  skinIndex = (skinIndex + 1) % SKINS.length;
  skinLabelTimer = 2;
  try { localStorage.setItem(SKIN_KEY, skinIndex); } catch {}
}

// ── Ship ──────────────────────────────────────────────────────────────────────
class Ship {
  constructor() { this.reset(); }

  reset() {
    this.x      = W / 2;
    this.y      = H / 2;
    this.angle  = -Math.PI / 2;
    this.vx     = 0;
    this.vy     = 0;
    this.radius = 12;
    this.thrusting     = false;
    this.invincible    = 3;
    this.shootCooldown = 0;
    this.speedTimer    = 0;   // power-up de velocidad activo (s)
    this.tripleTimer   = 0;   // power-up de triple disparo activo (s)
    this.shieldTimer   = 0;   // power-up de escudo activo (s)
    this.dead          = false;
  }

  update(dt) {
    if (this.dead) return;
    if (this.invincible    > 0) this.invincible    -= dt;
    if (this.shootCooldown > 0) this.shootCooldown -= dt;
    if (this.speedTimer    > 0) this.speedTimer    -= dt;
    if (this.tripleTimer   > 0) this.tripleTimer   -= dt;
    if (this.shieldTimer   > 0) this.shieldTimer   -= dt;

    const ROT   = 3.5;   // rad/s
    // Con el power-up de velocidad activo, el empuje se duplica
    const THRUST = 260 * (this.speedTimer > 0 ? 2 : 1);  // px/s²
    const DRAG   = 0.987;

    if (keys['ArrowLeft'])  this.angle -= ROT * dt;
    if (keys['ArrowRight']) this.angle += ROT * dt;

    this.thrusting = !!keys['ArrowUp'];
    if (this.thrusting) {
      this.vx += Math.cos(this.angle) * THRUST * dt;
      this.vy += Math.sin(this.angle) * THRUST * dt;
    }

    this.vx *= DRAG;
    this.vy *= DRAG;
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
  }

  tryShoot() {
    if (this.shootCooldown > 0 || this.dead) return [];
    this.shootCooldown = 0.2;
    const NOSE = 21;

    // Triple disparo: 3 balas simultáneas en línea recta, una tras otra
    if (this.tripleTimer > 0) {
      const GAP = 12;   // separación entre balas a lo largo de la línea de apuntado
      return [0, 1, 2].map(i => new Bullet(
        this.x + Math.cos(this.angle) * (NOSE + i * GAP),
        this.y + Math.sin(this.angle) * (NOSE + i * GAP),
        this.angle
      ));
    }

    const ox = this.x + Math.cos(this.angle) * NOSE;
    const oy = this.y + Math.sin(this.angle) * NOSE;
    return [new Bullet(ox, oy, this.angle)];
  }

  draw() {
    if (this.dead) return;
    // Parpadeo durante invencibilidad de reaparición
    if (this.invincible > 0 && Math.floor(this.invincible * 8) % 2 === 0) return;

    const skin = SKINS[skinIndex];

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);
    // Color según power-ups activos: cian (velocidad), magenta (triple),
    // amarillo (ambos); sin power-ups, el color de la skin activa
    ctx.strokeStyle = this.speedTimer > 0 && this.tripleTimer > 0 ? '#ff0'
                    : this.speedTimer > 0 ? '#0ff'
                    : this.tripleTimer    > 0 ? '#f0f'
                    : skin.color;
    ctx.lineWidth   = 1.5;
    ctx.lineJoin    = 'round';

    // Silueta de la skin activa
    trazarPoligono(skin.verts);
    ctx.stroke();

    // Llama del propulsor
    if (this.thrusting && Math.random() > 0.35) {
      ctx.beginPath();
      ctx.moveTo(-8, -4);
      ctx.lineTo(-8 - rand(6, 14), 0);
      ctx.lineTo(-8,  4);
      ctx.strokeStyle = 'rgba(255, 130, 0, 0.85)';
      ctx.stroke();
    }

    // Cúpula del escudo: círculo verde pulsante que parpadea al agotarse
    if (this.shieldTimer > 0 &&
        !(this.shieldTimer < 2 && Math.floor(this.shieldTimer * 8) % 2 === 0)) {
      const r = SHIELD_RADIUS + Math.sin(this.shieldTimer * 5) * 1.5;
      ctx.strokeStyle = 'rgba(0, 255, 0, 0.9)';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }
}

// ── Partículas (explosión) ────────────────────────────────────────────────────
class Particle {
  constructor(x, y, color = '255,255,255') {
    this.x  = x;
    this.y  = y;
    this.color = color;
    const angle = rand(0, Math.PI * 2);
    const speed = rand(30, 130);
    this.vx   = Math.cos(angle) * speed;
    this.vy   = Math.sin(angle) * speed;
    this.life = rand(0.4, 1.1);
    this.ttl  = this.life;
    this.dead = false;
  }

  update(dt) {
    this.x  += this.vx * dt;
    this.y  += this.vy * dt;
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  draw() {
    const alpha = this.ttl / this.life;
    ctx.strokeStyle = `rgba(${this.color},${alpha.toFixed(2)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(this.x, this.y);
    ctx.lineTo(this.x - this.vx * 0.05, this.y - this.vy * 0.05);
    ctx.stroke();
  }
}

// ── Power-up ──────────────────────────────────────────────────────────────────
const DROP_CHANCE      = 0.12;  // probabilidad de soltar power-up al destruir un asteroide
const POWERUP_TTL      = 10;     // segundos en pantalla sin recoger
const SPEED_BOOST_TIME = 5;      // duración del efecto de velocidad
const TRIPLE_TIME      = 5;      // duración del triple disparo
const SHIELD_TIME      = 6;      // duración del efecto de escudo (s)
const SHIELD_RADIUS    = 22;     // radio del escudo alrededor de la nave
const SHIELD_COLOR     = '0,255,0';  // verde, partículas del escudo

class PowerUp {
  constructor(x, y, type = 'velocidad') {
    this.x = x;
    this.y = y;
    this.type = type;   // extensible: futuros power-ups usarán otros tipos
    this.radius = 10;
    this.dead = false;

    // Deriva lenta, como un resto flotante del asteroide destruido
    const angle = rand(0, Math.PI * 2);
    const speed = rand(15, 40);
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;

    this.ttl  = POWERUP_TTL;
    this.life = POWERUP_TTL;
    this.age  = 0;
  }

  update(dt) {
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
    this.age += dt;
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  draw() {
    // Parpadea cuando está por desaparecer
    if (this.ttl < 3 && Math.floor(this.ttl * 8) % 2 === 0) return;

    // Pulso suave para llamar la atención
    const scale = 1 + 0.15 * Math.sin(this.age * 6);

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.scale(scale, scale);
    // Color según tipo: magenta triple, verde escudo, cian velocidad
    ctx.strokeStyle = this.type === 'triple' ? '#f0f'
                    : this.type === 'escudo' ? '#0f0'
                    : '#0ff';
    ctx.lineWidth   = 1.5;
    ctx.lineJoin    = 'round';

    if (this.type === 'triple') {
      // Tres trazos en línea recta: las balas del triple disparo
      ctx.beginPath();
      ctx.moveTo(-8, 0); ctx.lineTo(-4, 0);
      ctx.moveTo(-2, 0); ctx.lineTo( 2, 0);
      ctx.moveTo( 4, 0); ctx.lineTo( 8, 0);
      ctx.stroke();
    } else if (this.type === 'escudo') {
      // Cúpula de escudo
      ctx.beginPath();
      ctx.arc(0, 3, 8, Math.PI, 0);   // semicírculo superior
      ctx.closePath();                 // base plana
      ctx.stroke();
    } else {
      // Rayo de velocidad
      ctx.beginPath();
      ctx.moveTo( 3, -8);
      ctx.lineTo(-3, -1);
      ctx.lineTo( 0, -1);
      ctx.lineTo(-3,  8);
      ctx.lineTo( 3,  1);
      ctx.lineTo( 0,  1);
      ctx.closePath();
      ctx.stroke();
    }
    ctx.restore();
  }
}

// ── Estado del juego ──────────────────────────────────────────────────────────
let ship, bullets, asteroids, particles, powerUps;
let score, lives, level;
let state;      // 'playing' | 'dead' | 'gameover'
let deadTimer;
let fugazTimer; // cuenta atrás (s) para la próxima estrella fugaz

function spawnAsteroids(count) {
  const SAFE_DIST = 130;
  for (let i = 0; i < count; i++) {
    let x, y;
    do {
      x = rand(0, W);
      y = rand(0, H);
    } while (Math.hypot(x - W / 2, y - H / 2) < SAFE_DIST);
    asteroids.push(new Asteroid(x, y, 3));
  }
}

// Una estrella fugaz entra desde un borde apuntando hacia dentro del lienzo,
// reintentando el punto de entrada si queda demasiado cerca de la nave
function spawnFugaz() {
  const SAFE_DIST = 150;
  let x, y;
  do {
    const borde = randInt(0, 3);   // 0 arriba, 1 abajo, 2 izquierda, 3 derecha
    if (borde === 0)      { x = rand(0, W); y = 0; }
    else if (borde === 1) { x = rand(0, W); y = H; }
    else if (borde === 2) { x = 0; y = rand(0, H); }
    else                  { x = W; y = rand(0, H); }
  } while (Math.hypot(x - ship.x, y - ship.y) < SAFE_DIST);

  const angle = Math.atan2(H / 2 - y, W / 2 - x) + rand(-0.6, 0.6);
  asteroids.push(new Asteroid(x, y, 1, true, angle));
}

function initGame() {
  ship          = new Ship();
  bullets   = [];
  asteroids = [];
  particles = [];
  powerUps  = [];
  score  = 0;
  lives  = 3;
  level  = 1;
  state  = 'playing';
  fugazTimer = 4;   // la primera estrella fugaz llega a los 4 s
  spawnAsteroids(4);
}

function nextLevel() {
  level++;
  bullets   = [];
  particles = [];
  // Los efectos activos sobreviven el cambio de nivel
  const boost  = ship.speedTimer;
  const triple = ship.tripleTimer;
  const shield = ship.shieldTimer;
  ship.reset();
  ship.speedTimer  = boost;
  ship.tripleTimer = triple;
  ship.shieldTimer = shield;
  fugazTimer = 4;   // la primera estrella fugaz del nivel llega a los 4 s
  spawnAsteroids(3 + level);
}

function explode(x, y, count = 8, color = '255,255,255') {
  for (let i = 0; i < count; i++) particles.push(new Particle(x, y, color));
}

function killShip() {
  explode(ship.x, ship.y, 14);
  ship.dead = true;
  lives--;
  if (lives <= 0) {
    state = 'gameover';
  } else {
    state     = 'dead';
    deadTimer = 2;
  }
}

// ── Update ────────────────────────────────────────────────────────────────────
function update(dt) {
  // Cambio de skin con S (cosmético: permitido en cualquier estado)
  if (pressed('KeyS')) cycleSkin();
  if (skinLabelTimer > 0) skinLabelTimer -= dt;

  if (state === 'gameover') {
    if (pressed('Space')) initGame();
    particles.forEach(p => p.update(dt));
    particles = particles.filter(p => !p.dead);
    return;
  }

  if (state === 'dead') {
    deadTimer -= dt;
    particles.forEach(p => p.update(dt));
    particles = particles.filter(p => !p.dead);
    asteroids.forEach(a => a.update(dt));
    asteroids = asteroids.filter(a => !a.dead);   // p. ej., una estrella fugaz expirada
    powerUps.forEach(p => p.update(dt));
    powerUps = powerUps.filter(p => !p.dead);
    if (deadTimer <= 0) { state = 'playing'; ship.reset(); }
    return;
  }

  // Disparar
  if (pressed('Space')) {
    bullets.push(...ship.tryShoot());
  }

  // Aparición periódica de estrellas fugaces
  fugazTimer -= dt;
  if (fugazTimer <= 0) {
    spawnFugaz();
    fugazTimer = rand(8, 13);
  }

  ship.update(dt);
  bullets.forEach(b => b.update(dt));
  asteroids.forEach(a => a.update(dt));
  particles.forEach(p => p.update(dt));
  powerUps.forEach(p => p.update(dt));

  bullets   = bullets.filter(b => !b.dead);
  particles = particles.filter(p => !p.dead);
  powerUps  = powerUps.filter(p => !p.dead);

  // Bala vs asteroide
  const newAsteroids = [];
  for (const b of bullets) {
    for (const a of asteroids) {
      if (!a.dead && !b.dead && dist(b, a) < a.radius) {
        b.dead = true;
        a.dead = true;
        // La estrella fugaz puntúa alto; los asteroides normales, por tamaño
        if (a.fugaz) {
          score += FUGAZ_POINTS;
          explode(a.x, a.y, 12, FUGAZ_COLOR);
        } else {
          score += POINTS[a.size];
          explode(a.x, a.y, a.size * 5);
        }
        newAsteroids.push(...a.split());
        // Probabilidad de soltar un power-up (máx. 1 en pantalla);
        // el tipo se sortea a partes iguales entre los disponibles
        if (powerUps.length === 0 && Math.random() < DROP_CHANCE) {
          const roll = Math.random();   // 1/3 de probabilidad para cada tipo
          const type = roll < 1/3 ? 'velocidad' : roll < 2/3 ? 'triple' : 'escudo';
          powerUps.push(new PowerUp(a.x, a.y, type));
        }
      }
    }
  }
  asteroids = asteroids.filter(a => !a.dead).concat(newAsteroids);
  bullets   = bullets.filter(b => !b.dead);

  // Nave vs asteroide
  // Con el escudo activo, la amenaza explota al tocar su borde (sin dividirse
  // ni puntuar); sin escudo, la colisión cuesta una vida
  if (ship.shieldTimer > 0) {
    for (const a of asteroids) {
      if (!a.dead && dist(ship, a) < SHIELD_RADIUS + a.radius) {
        a.dead = true;
        explode(a.x, a.y, a.fugaz ? 12 : a.size * 5, a.fugaz ? FUGAZ_COLOR : SHIELD_COLOR);
      }
    }
    asteroids = asteroids.filter(a => !a.dead);
  } else if (ship.invincible <= 0) {
    for (const a of asteroids) {
      if (dist(ship, a) < ship.radius + a.radius * 0.82) {
        killShip();
        break;
      }
    }
  }

  // Nave vs power-up (se recoge incluso invulnerable)
  for (const p of powerUps) {
    if (dist(ship, p) < ship.radius + p.radius) {
      p.dead = true;
      if (p.type === 'triple') {
        ship.tripleTimer = TRIPLE_TIME;
        explode(p.x, p.y, 10, '255,0,255');
      } else if (p.type === 'escudo') {
        ship.shieldTimer = SHIELD_TIME;
        explode(p.x, p.y, 10, SHIELD_COLOR);
      } else {
        ship.speedTimer = SPEED_BOOST_TIME;
        explode(p.x, p.y, 10, '0,255,255');
      }
    }
  }

  // Nivel completado
  if (asteroids.length === 0) nextLevel();
}

// ── Draw ──────────────────────────────────────────────────────────────────────
function drawLifeIcon(x, y) {
  const skin = SKINS[skinIndex];
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-Math.PI / 2);
  ctx.scale(0.5, 0.5);
  ctx.strokeStyle = skin.color;
  ctx.lineWidth   = 2.4;   // compensa el scale(0.5): 1.2 px efectivos
  ctx.lineJoin    = 'round';
  trazarPoligono(skin.verts);
  ctx.stroke();
  ctx.restore();
}

function drawHUD() {
  ctx.fillStyle = '#fff';
  ctx.font = '15px monospace';

  ctx.textAlign = 'left';
  ctx.fillText(`SCORE  ${score}`, 14, 26);

  ctx.textAlign = 'center';
  ctx.fillText(`NIVEL ${level}`, W / 2, 26);

  for (let i = 0; i < lives; i++)
    drawLifeIcon(W - 16 - i * 22, 18);

  // Cuenta regresiva de los power-ups activos
  if (!ship.dead && ship.speedTimer > 0) {
    ctx.fillStyle = '#0ff';
    ctx.font      = '13px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`VELOCIDAD ${ship.speedTimer.toFixed(1)}`, W - 14, 52);
  }
  if (!ship.dead && ship.tripleTimer > 0) {
    ctx.fillStyle = '#f0f';
    ctx.font      = '13px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`TRIPLE ${ship.tripleTimer.toFixed(1)}`, W - 14, 70);
  }
  if (!ship.dead && ship.shieldTimer > 0) {
    ctx.fillStyle = '#0f0';
    ctx.font      = '13px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`ESCUDO ${ship.shieldTimer.toFixed(1)}`, W - 14, 88);
  }

  // Aviso del skin activo tras cambiarlo con S
  if (skinLabelTimer > 0) {
    ctx.fillStyle = '#fff';
    ctx.font      = '13px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`SKIN: ${SKINS[skinIndex].nombre}`, W / 2, 48);
  }

}

function drawOverlay(title, sub) {
  ctx.textAlign   = 'center';
  ctx.fillStyle   = '#fff';
  ctx.font        = 'bold 46px monospace';
  ctx.fillText(title, W / 2, H / 2 - 18);
  ctx.font        = '18px monospace';
  ctx.fillStyle   = 'rgba(255,255,255,0.65)';
  ctx.fillText(sub, W / 2, H / 2 + 22);
}

function draw() {
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);

  particles.forEach(p => p.draw());
  asteroids.forEach(a => a.draw());
  powerUps.forEach(p => p.draw());
  bullets.forEach(b => b.draw());
  ship.draw();

  drawHUD();

  if (state === 'gameover')
    drawOverlay('GAME OVER', `PUNTAJE: ${score}   —   ESPACIO PARA REINICIAR`);
}

// ── Loop principal ────────────────────────────────────────────────────────────
let lastTime = null;

function loop(ts) {
  const dt = lastTime === null ? 0 : Math.min((ts - lastTime) / 1000, 0.05);
  lastTime = ts;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

initGame();
requestAnimationFrame(loop);
