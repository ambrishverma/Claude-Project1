// ============================================================
// MARIO FIGHTER - Street Brawler Platformer
// A Mario-style platformer with Street Fighter combat moves
// ============================================================

const canvas = document.getElementById('gameCanvas');
canvas.tabIndex = 1;
canvas.focus();
canvas.addEventListener('click', () => canvas.focus());
const ctx = canvas.getContext('2d');
const W = canvas.width;
const H = canvas.height;

// ============================================================
// AUDIO SYSTEM (Web Audio API - synthesized sounds)
// ============================================================
const AudioCtx = window.AudioContext || window.webkitAudioContext;
let audioCtx;
function ensureAudio() {
    if (!audioCtx) audioCtx = new AudioCtx();
}
function playSound(freq, duration, type = 'square', vol = 0.15) {
    try {
        ensureAudio();
        const o = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        o.type = type;
        o.frequency.setValueAtTime(freq, audioCtx.currentTime);
        g.gain.setValueAtTime(vol, audioCtx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
        o.connect(g);
        g.connect(audioCtx.destination);
        o.start();
        o.stop(audioCtx.currentTime + duration);
    } catch (e) {}
}
const SFX = {
    jump: () => { playSound(400, 0.15); setTimeout(() => playSound(600, 0.1), 50); },
    punch: () => playSound(200, 0.08, 'sawtooth', 0.2),
    kick: () => playSound(150, 0.12, 'sawtooth', 0.25),
    uppercut: () => { playSound(300, 0.1); setTimeout(() => playSound(500, 0.15), 60); },
    hadouken: () => { playSound(180, 0.3, 'sine', 0.2); playSound(220, 0.3, 'sine', 0.15); },
    spinKick: () => playSound(250, 0.2, 'triangle', 0.2),
    superCombo: () => { for (let i = 0; i < 5; i++) setTimeout(() => playSound(300 + i * 80, 0.15, 'square', 0.2), i * 80); },
    hit: () => playSound(120, 0.1, 'noise' === 'noise' ? 'sawtooth' : 'sawtooth', 0.3),
    enemyDie: () => { playSound(400, 0.1); setTimeout(() => playSound(300, 0.1), 50); setTimeout(() => playSound(200, 0.2), 100); },
    playerHurt: () => playSound(100, 0.2, 'sawtooth', 0.25),
    levelUp: () => { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => playSound(f, 0.2, 'square', 0.15), i * 120)); },
    gameOver: () => { [400, 350, 300, 200].forEach((f, i) => setTimeout(() => playSound(f, 0.3, 'triangle', 0.2), i * 200)); },
    menuSelect: () => playSound(600, 0.08, 'square', 0.1),
    coin: () => { playSound(988, 0.08); setTimeout(() => playSound(1319, 0.15), 60); },
};

// ============================================================
// INPUT SYSTEM
// ============================================================
const keys = {};
const justPressed = {};
const justPressedBuffer = {};
window.addEventListener('keydown', e => {
    if (!keys[e.code]) justPressedBuffer[e.code] = true;
    keys[e.code] = true;
    e.preventDefault();
});
window.addEventListener('keyup', e => { keys[e.code] = false; e.preventDefault(); });
function isDown(code) { return !!keys[code]; }
function wasPressed(code) { return !!justPressed[code]; }
function clearJustPressed() {
    for (const k in justPressed) delete justPressed[k];
    for (const k in justPressedBuffer) { justPressed[k] = true; delete justPressedBuffer[k]; }
}

// ============================================================
// PARTICLE SYSTEM
// ============================================================
const particles = [];
function spawnParticles(x, y, count, color, speed = 3, life = 30) {
    for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const spd = Math.random() * speed + 1;
        particles.push({ x, y, vx: Math.cos(angle) * spd, vy: Math.sin(angle) * spd - 1, life, maxLife: life, color, size: Math.random() * 4 + 2 });
    }
}
function spawnText(x, y, text, color = '#fff') {
    particles.push({ x, y, vx: 0, vy: -2, life: 45, maxLife: 45, text, color, size: 16 });
}
function updateParticles() {
    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx; p.y += p.vy;
        if (!p.text) p.vy += 0.1;
        p.life--;
        if (p.life <= 0) particles.splice(i, 1);
    }
}
function drawParticles(cam) {
    particles.forEach(p => {
        const alpha = p.life / p.maxLife;
        ctx.globalAlpha = alpha;
        if (p.text) {
            ctx.fillStyle = p.color;
            ctx.font = `bold ${p.size}px Courier New`;
            ctx.textAlign = 'center';
            ctx.fillText(p.text, p.x - cam.x, p.y - cam.y);
        } else {
            ctx.fillStyle = p.color;
            ctx.fillRect(p.x - cam.x - p.size / 2, p.y - cam.y - p.size / 2, p.size, p.size);
        }
        ctx.globalAlpha = 1;
    });
}

// ============================================================
// SCREEN SHAKE
// ============================================================
let shakeAmount = 0;
let shakeDuration = 0;
function triggerShake(amount, duration) { shakeAmount = amount; shakeDuration = duration; }
function getShakeOffset() {
    if (shakeDuration > 0) {
        shakeDuration--;
        return { x: (Math.random() - 0.5) * shakeAmount, y: (Math.random() - 0.5) * shakeAmount };
    }
    return { x: 0, y: 0 };
}

// ============================================================
// CAMERA
// ============================================================
const camera = { x: 0, y: 0 };
function updateCamera(target, levelWidth) {
    camera.x += (target.x - W / 2 - camera.x) * 0.1;
    camera.y += (target.y - H / 2 + 50 - camera.y) * 0.08;
    camera.x = Math.max(0, Math.min(camera.x, levelWidth - W));
    camera.y = Math.max(-100, Math.min(camera.y, 100));
}

// ============================================================
// GAME STATE
// ============================================================
let gameState = 'menu'; // menu, levelSelect, playing, paused, gameOver, victory, levelComplete
let currentLevel = 0;
let score = 0;
let lives = 3;
let player, enemies, platforms, projectiles, hazards, coins, levelWidth, levelGoalX;
let comboCount = 0;
let comboTimer = 0;
let levelTransitionTimer = 0;
let menuSelection = 0;
let bossDefeated = false;

// ============================================================
// LEVEL DEFINITIONS
// ============================================================
const LEVEL_DEFS = [
    {
        name: 'Streets of Mushroom Town',
        difficulty: 1,
        bgColor1: '#1a0a2e', bgColor2: '#16213e', groundColor: '#2d5a27',
        platformColor: '#8b4513', width: 4000,
        description: 'A peaceful town... until the fighters arrived!',
    },
    {
        name: 'Koopa Dojo',
        difficulty: 2,
        bgColor1: '#2e1a0a', bgColor2: '#3e2116', groundColor: '#5a3d27',
        platformColor: '#a0522d', width: 5000,
        description: 'Train with the Koopa masters... or defeat them!',
    },
    {
        name: 'Sky Fortress',
        difficulty: 3,
        bgColor1: '#0a1a2e', bgColor2: '#162e3e', groundColor: '#4a7a8a',
        platformColor: '#708090', width: 5500,
        description: 'High above the clouds, danger lurks on every platform!',
    },
    {
        name: 'Lava Dungeon',
        difficulty: 4,
        bgColor1: '#2e0a0a', bgColor2: '#3e1616', groundColor: '#5a2727',
        platformColor: '#8b0000', width: 6000,
        description: 'The heat is on! Watch your step over the lava!',
    },
    {
        name: 'Final Castle',
        difficulty: 5,
        bgColor1: '#0a0a0a', bgColor2: '#1a1a2e', groundColor: '#333',
        platformColor: '#555', width: 7000,
        description: 'The ultimate challenge. Defeat the Dark King!',
    },
];

// ============================================================
// PLAYER
// ============================================================
function createPlayer() {
    return {
        x: 100, y: H - 120, w: 36, h: 52,
        vx: 0, vy: 0,
        speed: 4.5, jumpPower: -12, gravity: 0.6,
        onGround: false, jumps: 0, maxJumps: 2,
        facing: 1, // 1 right, -1 left
        health: 100, maxHealth: 100,
        energy: 0, maxEnergy: 100,
        state: 'idle', // idle, run, jump, fall, punch, kick, uppercut, spinKick, hadouken, superCombo, hurt, dead
        stateTimer: 0,
        invincible: 0,
        attackHitbox: null,
        attackDamage: 0,
        attackHit: false,
        crouching: false,
        // animation
        animFrame: 0,
        animTimer: 0,
    };
}

function updatePlayer(p, dt) {
    // Invincibility timer
    if (p.invincible > 0) p.invincible--;

    // Attack state timers
    if (p.stateTimer > 0) {
        p.stateTimer--;
        if (p.stateTimer <= 0) {
            p.state = p.onGround ? 'idle' : 'fall';
            p.attackHitbox = null;
        }
        // Apply attack hitboxes at the right frame
        applyAttackHitbox(p);
        // During attack, still apply gravity
        p.vy += p.gravity;
        p.y += p.vy;
        applyPlatformCollision(p);
        return;
    }

    // Movement
    let moving = false;
    p.crouching = false;
    if (isDown('ArrowLeft') || isDown('KeyA')) { p.vx = -p.speed; p.facing = -1; moving = true; }
    else if (isDown('ArrowRight') || isDown('KeyD')) { p.vx = p.speed; p.facing = 1; moving = true; }
    else { p.vx *= 0.7; if (Math.abs(p.vx) < 0.5) p.vx = 0; }

    if (isDown('ArrowDown') || isDown('KeyS')) p.crouching = true;

    // Jump
    if ((wasPressed('Space') || wasPressed('ArrowUp') || wasPressed('KeyW')) && p.jumps < p.maxJumps) {
        p.vy = p.jumpPower;
        p.jumps++;
        p.onGround = false;
        SFX.jump();
    }

    // Combat inputs
    if (wasPressed('KeyJ')) {
        if (isDown('ArrowUp') || isDown('KeyW')) {
            startAttack(p, 'uppercut', 18, 25, 15);
            p.vy = -10;
            SFX.uppercut();
        } else {
            startAttack(p, 'punch', 10, 15, 10);
            SFX.punch();
        }
    } else if (wasPressed('KeyK')) {
        if (isDown('ArrowDown') || isDown('KeyS')) {
            startAttack(p, 'spinKick', 18, 20, 14);
            SFX.spinKick();
        } else {
            startAttack(p, 'kick', 14, 18, 12);
            SFX.kick();
        }
    } else if (wasPressed('KeyL')) {
        startAttack(p, 'hadouken', 5, 12, 18);
        SFX.hadouken();
        // Spawn projectile
        projectiles.push({
            x: p.x + (p.facing > 0 ? p.w : -16), y: p.y + p.h / 2 - 8,
            w: 24, h: 16, vx: p.facing * 7, vy: 0,
            damage: 15, owner: 'player', life: 80,
            color: '#00bfff',
        });
    } else if (wasPressed('KeyX') && p.energy >= p.maxEnergy) {
        startAttack(p, 'superCombo', 30, 40, 35);
        p.energy = 0;
        SFX.superCombo();
        triggerShake(8, 20);
        spawnParticles(p.x + p.w / 2, p.y + p.h / 2, 30, '#ff0', 6, 40);
    }

    // Physics
    p.vy += p.gravity;
    p.x += p.vx;
    p.y += p.vy;

    // Platform collision
    applyPlatformCollision(p);

    // Level bounds
    p.x = Math.max(0, Math.min(p.x, levelWidth - p.w));

    // State
    if (p.stateTimer <= 0) {
        if (!p.onGround) p.state = p.vy < 0 ? 'jump' : 'fall';
        else if (moving) p.state = 'run';
        else p.state = 'idle';
    }

    // Animation
    p.animTimer++;
    if (p.animTimer > 6) { p.animTimer = 0; p.animFrame = (p.animFrame + 1) % 4; }

    // Combo timer
    if (comboTimer > 0) {
        comboTimer--;
        if (comboTimer <= 0) comboCount = 0;
    }

    // Check goal
    if (p.x + p.w >= levelGoalX && (currentLevel < 4 || bossDefeated)) {
        if (enemies.filter(e => e.isBoss && e.health > 0).length === 0) {
            gameState = 'levelComplete';
            levelTransitionTimer = 120;
            SFX.levelUp();
            score += 1000 * (currentLevel + 1);
        }
    }
}

function startAttack(p, state, damage, range, duration) {
    p.state = state;
    p.stateTimer = duration;
    p.attackDamage = damage;
    p.attackHit = false;
    p.attackRange = range;
}

function applyAttackHitbox(p) {
    if (p.attackHit) return;
    const mid = p.stateTimer;
    // Activate hitbox in the middle portion of the attack
    const totalDuration = p.state === 'superCombo' ? 35 : p.state === 'spinKick' ? 14 : p.state === 'uppercut' ? 15 : p.state === 'kick' ? 12 : 10;
    const activateAt = Math.floor(totalDuration * 0.6);
    const endAt = Math.floor(totalDuration * 0.2);

    if (mid <= activateAt && mid >= endAt) {
        let hx, hy, hw, hh;
        const range = p.attackRange || 20;
        if (p.state === 'uppercut') {
            hx = p.x + (p.facing > 0 ? p.w - 5 : -range + 5);
            hy = p.y - 10; hw = range; hh = p.h;
        } else if (p.state === 'spinKick') {
            hx = p.x - 15; hy = p.y + 10; hw = p.w + 30; hh = p.h - 10;
        } else if (p.state === 'superCombo') {
            hx = p.x - 20; hy = p.y - 10; hw = p.w + 40; hh = p.h + 20;
        } else {
            hx = p.x + (p.facing > 0 ? p.w : -range);
            hy = p.y + 10; hw = range; hh = p.h - 20;
        }
        p.attackHitbox = { x: hx, y: hy, w: hw, h: hh };

        // Check hits on enemies
        enemies.forEach(e => {
            if (e.health <= 0 || e.invincible > 0) return;
            if (rectsOverlap(p.attackHitbox, e)) {
                let dmg = p.attackDamage;
                comboCount++;
                comboTimer = 60;
                if (comboCount > 1) dmg = Math.floor(dmg * (1 + comboCount * 0.15));
                hurtEnemy(e, dmg, p.facing);
                p.energy = Math.min(p.maxEnergy, p.energy + 8);
                if (p.state === 'superCombo') {
                    // Super hits multiple times, don't set attackHit
                } else {
                    p.attackHit = true;
                }
            }
        });
    } else {
        p.attackHitbox = null;
    }
}

function applyPlatformCollision(entity) {
    entity.onGround = false;

    // Ground
    const groundY = H - 60;
    if (entity.y + entity.h >= groundY) {
        entity.y = groundY - entity.h;
        entity.vy = 0;
        entity.onGround = true;
        if (entity.jumps !== undefined) entity.jumps = 0;
    }

    // Platforms
    platforms.forEach(plat => {
        if (plat.type === 'hazard') return;
        if (entity.vy >= 0 &&
            entity.x + entity.w > plat.x && entity.x < plat.x + plat.w &&
            entity.y + entity.h >= plat.y && entity.y + entity.h <= plat.y + plat.h + 8) {
            entity.y = plat.y - entity.h;
            entity.vy = 0;
            entity.onGround = true;
            if (entity.jumps !== undefined) entity.jumps = 0;
            if (plat.vx) entity.x += plat.vx;
        }
    });
}

function hurtEnemy(e, damage, dir) {
    e.health -= damage;
    e.invincible = 10;
    e.vx = dir * 4;
    e.vy = -3;
    e.hurtTimer = 12;
    SFX.hit();
    triggerShake(3, 5);
    spawnParticles(e.x + e.w / 2, e.y + e.h / 2, 8, '#ff4444', 3, 15);
    if (comboCount > 1) {
        spawnText(e.x + e.w / 2, e.y - 20, `${comboCount}x COMBO!`, '#ff0');
    }
    spawnText(e.x + e.w / 2, e.y - 5, `-${damage}`, '#f66');
    if (e.health <= 0) {
        SFX.enemyDie();
        spawnParticles(e.x + e.w / 2, e.y + e.h / 2, 20, e.color || '#f80', 5, 30);
        score += e.scoreValue || 100;
        spawnText(e.x + e.w / 2, e.y - 30, `+${e.scoreValue || 100}`, '#0f0');
        if (e.isBoss) bossDefeated = true;
    }
}

function hurtPlayer(damage) {
    if (player.invincible > 0 || player.stateTimer > 0 && player.state === 'superCombo') return;
    player.health -= damage;
    player.invincible = 45;
    player.vy = -5;
    SFX.playerHurt();
    triggerShake(5, 8);
    spawnParticles(player.x + player.w / 2, player.y + player.h / 2, 10, '#ff0000', 3, 20);
    if (player.health <= 0) {
        lives--;
        if (lives <= 0) {
            gameState = 'gameOver';
            SFX.gameOver();
        } else {
            player.health = player.maxHealth;
            player.x = 100;
            player.y = H - 200;
            player.invincible = 90;
        }
    }
}

function drawPlayer(p, cam) {
    const sx = p.x - cam.x;
    const sy = p.y - cam.y;

    // Blink when invincible
    if (p.invincible > 0 && Math.floor(p.invincible / 3) % 2 === 0) return;

    ctx.save();
    ctx.translate(sx + p.w / 2, sy + p.h / 2);
    if (p.facing < 0) ctx.scale(-1, 1);
    ctx.translate(-p.w / 2, -p.h / 2);

    // Body
    const isAttacking = p.stateTimer > 0;
    const bodyColor = isAttacking ? '#ff4444' : '#e84040';
    const shirtColor = '#cc2222';
    const pantsColor = '#2244aa';

    // Legs
    ctx.fillStyle = pantsColor;
    if (p.state === 'run') {
        const legOff = Math.sin(p.animFrame * 1.5) * 6;
        ctx.fillRect(6, p.h - 20, 10, 20);
        ctx.fillRect(20, p.h - 20 + legOff, 10, 20 - legOff);
    } else if (p.state === 'kick' || p.state === 'spinKick') {
        ctx.fillRect(4, p.h - 20, 10, 20);
        ctx.fillRect(18, p.h - 26, 22, 8); // extended kick leg
    } else {
        ctx.fillRect(8, p.h - 20, 10, 20);
        ctx.fillRect(18, p.h - 20, 10, 20);
    }

    // Shoes
    ctx.fillStyle = '#8B4513';
    if (p.state === 'kick' || p.state === 'spinKick') {
        ctx.fillRect(4, p.h - 2, 12, 4);
        ctx.fillRect(36, p.h - 28, 8, 8);
    } else {
        ctx.fillRect(6, p.h - 2, 14, 4);
        ctx.fillRect(16, p.h - 2, 14, 4);
    }

    // Torso
    ctx.fillStyle = shirtColor;
    ctx.fillRect(4, 14, 28, 22);

    // Arms
    ctx.fillStyle = '#ffcc99';
    if (p.state === 'punch') {
        ctx.fillRect(24, 16, 20, 8); // extended punch arm
        ctx.fillRect(0, 20, 10, 8);
    } else if (p.state === 'uppercut') {
        ctx.fillRect(20, -4, 8, 22); // raised arm
        ctx.fillRect(0, 20, 10, 8);
    } else if (p.state === 'hadouken') {
        ctx.fillRect(24, 18, 16, 8);
        ctx.fillRect(24, 26, 16, 8);
    } else if (p.state === 'superCombo') {
        const off = Math.sin(Date.now() * 0.02) * 5;
        ctx.fillRect(24 + off, 14, 16, 8);
        ctx.fillRect(-6 - off, 20, 14, 8);
        // Glow effect
        ctx.fillStyle = 'rgba(255,255,0,0.4)';
        ctx.fillRect(-10, -5, p.w + 20, p.h + 10);
    } else {
        ctx.fillRect(-2, 18, 10, 14);
        ctx.fillRect(28, 18, 10, 14);
    }

    // Head
    ctx.fillStyle = '#ffcc99';
    ctx.fillRect(8, 0, 20, 16);

    // Hat (red cap like Mario)
    ctx.fillStyle = '#dd1111';
    ctx.fillRect(4, -2, 28, 8);
    ctx.fillRect(20, -5, 16, 6);

    // Eyes
    ctx.fillStyle = '#000';
    ctx.fillRect(14, 5, 4, 4);
    ctx.fillRect(22, 5, 4, 4);

    // Mustache
    ctx.fillStyle = '#5a3a1a';
    ctx.fillRect(12, 10, 16, 3);

    // Super combo aura
    if (p.state === 'superCombo') {
        ctx.strokeStyle = `rgba(255,255,0,${0.5 + Math.sin(Date.now() * 0.01) * 0.3})`;
        ctx.lineWidth = 3;
        ctx.strokeRect(-6, -6, p.w + 12, p.h + 12);
    }

    ctx.restore();

    // Attack hitbox debug (disabled)
    // if (p.attackHitbox) { ctx.strokeStyle='#f00'; ctx.strokeRect(p.attackHitbox.x-cam.x,p.attackHitbox.y-cam.y,p.attackHitbox.w,p.attackHitbox.h); }
}

// ============================================================
// ENEMIES
// ============================================================
function createEnemy(type, x, y, level) {
    const diff = LEVEL_DEFS[level].difficulty;
    const base = {
        x, y, w: 32, h: 48, vx: 0, vy: 0,
        health: 30, maxHealth: 30,
        onGround: false, facing: -1,
        gravity: 0.6, speed: 1.5,
        state: 'idle', stateTimer: 0,
        hurtTimer: 0, invincible: 0,
        attackCooldown: 0, attackRange: 40,
        scoreValue: 100, type,
        color: '#e08020',
        animFrame: 0, animTimer: 0,
        aiTimer: 0, isBoss: false,
        damage: 8,
        seenPlayer: false,
        patrolDir: 1, patrolDist: 0, patrolMax: 120,
    };

    switch (type) {
        case 'goomba':
            base.health = 15 + diff * 5; base.maxHealth = base.health;
            base.speed = 1 + diff * 0.2; base.damage = 5 + diff * 2;
            base.color = '#a05020'; base.scoreValue = 50 + diff * 20;
            base.w = 30; base.h = 32;
            break;
        case 'koopa':
            base.health = 30 + diff * 10; base.maxHealth = base.health;
            base.speed = 1.5 + diff * 0.3; base.damage = 8 + diff * 3;
            base.color = '#20a040'; base.scoreValue = 150 + diff * 30;
            base.attackRange = 45;
            break;
        case 'shuriken':
            base.health = 20 + diff * 8; base.maxHealth = base.health;
            base.speed = 1 + diff * 0.15; base.damage = 10 + diff * 2;
            base.color = '#6020a0'; base.scoreValue = 200 + diff * 30;
            base.attackRange = 300; base.attackCooldown = 0;
            break;
        case 'brute':
            base.health = 60 + diff * 20; base.maxHealth = base.health;
            base.speed = 0.7 + diff * 0.1; base.damage = 15 + diff * 4;
            base.color = '#666'; base.scoreValue = 300 + diff * 50;
            base.w = 44; base.h = 56; base.attackRange = 50;
            break;
        case 'boss':
            base.health = 150 + diff * 80; base.maxHealth = base.health;
            base.speed = 1.2 + diff * 0.3; base.damage = 12 + diff * 5;
            base.color = '#cc0000'; base.scoreValue = 1000 + diff * 500;
            base.w = 52; base.h = 64; base.attackRange = 60;
            base.isBoss = true;
            break;
    }
    return base;
}

function updateEnemy(e) {
    if (e.health <= 0) return;
    if (e.invincible > 0) e.invincible--;
    if (e.hurtTimer > 0) { e.hurtTimer--; e.vy += e.gravity; e.y += e.vy; e.x += e.vx; e.vx *= 0.85; applyPlatformCollision(e); return; }
    if (e.attackCooldown > 0) e.attackCooldown--;

    const dx = player.x - e.x;
    const dy = player.y - e.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    e.facing = dx > 0 ? 1 : -1;
    e.seenPlayer = dist < 400;

    e.animTimer++;
    if (e.animTimer > 8) { e.animTimer = 0; e.animFrame = (e.animFrame + 1) % 4; }

    // AI per type
    switch (e.type) {
        case 'goomba':
            aiPatrol(e, dist);
            break;
        case 'koopa':
            aiChase(e, dist, dx, 200, 40);
            break;
        case 'shuriken':
            aiRanged(e, dist, dx);
            break;
        case 'brute':
            aiChase(e, dist, dx, 250, 45);
            break;
        case 'boss':
            aiBoss(e, dist, dx);
            break;
    }

    e.vy += e.gravity;
    e.x += e.vx;
    e.y += e.vy;
    applyPlatformCollision(e);
    e.x = Math.max(0, Math.min(e.x, levelWidth - e.w));

    // Contact damage
    if (e.stateTimer > 0 || e.type === 'goomba') {
        if (rectsOverlap(player, e) && player.invincible <= 0 && player.state !== 'superCombo') {
            hurtPlayer(e.damage);
        }
    }
}

function aiPatrol(e, dist) {
    e.vx = e.speed * e.patrolDir;
    e.patrolDist += Math.abs(e.vx);
    if (e.patrolDist > e.patrolMax) { e.patrolDir *= -1; e.patrolDist = 0; }
    if (dist < 150) { e.facing = player.x > e.x ? 1 : -1; e.vx = e.speed * e.facing * 1.5; }
}

function aiChase(e, dist, dx, chaseDist, atkRange) {
    if (dist < chaseDist && dist > atkRange) {
        e.vx = e.speed * (dx > 0 ? 1 : -1);
        e.state = 'run';
    } else if (dist <= atkRange && e.attackCooldown <= 0) {
        e.vx = 0;
        e.state = 'attack';
        e.stateTimer = 15;
        e.attackCooldown = 40 + Math.random() * 30;
        if (rectsOverlap({ x: e.x + (e.facing > 0 ? e.w : -atkRange), y: e.y, w: atkRange, h: e.h }, player)) {
            hurtPlayer(e.damage);
        }
    } else {
        aiPatrol(e, dist);
    }
    if (e.stateTimer > 0) e.stateTimer--;
}

function aiRanged(e, dist, dx) {
    if (dist < 100) {
        e.vx = -e.facing * e.speed * 1.5; // back away
    } else if (dist > 350) {
        e.vx = (dx > 0 ? 1 : -1) * e.speed;
    } else {
        e.vx *= 0.8;
        if (e.attackCooldown <= 0) {
            e.attackCooldown = 60 + Math.random() * 40;
            projectiles.push({
                x: e.x + (e.facing > 0 ? e.w : -12), y: e.y + e.h / 2 - 6,
                w: 12, h: 12, vx: e.facing * 5, vy: 0,
                damage: e.damage, owner: 'enemy', life: 120,
                color: '#a040ff',
            });
        }
    }
}

function aiBoss(e, dist, dx) {
    e.aiTimer++;
    const phase = e.health < e.maxHealth * 0.5 ? 2 : 1;
    const atkSpeed = phase === 2 ? 0.7 : 1;

    if (dist > 60) {
        e.vx = (dx > 0 ? 1 : -1) * e.speed * (phase === 2 ? 1.5 : 1);
        e.state = 'run';
    } else {
        e.vx = 0;
    }

    if (e.attackCooldown <= 0) {
        const attack = Math.random();
        if (attack < 0.3) {
            // Melee
            e.state = 'attack'; e.stateTimer = 20;
            e.attackCooldown = Math.floor(35 * atkSpeed);
            if (dist < 70) hurtPlayer(e.damage);
        } else if (attack < 0.6) {
            // Jump attack
            e.vy = -12; e.vx = (dx > 0 ? 1 : -1) * 5;
            e.attackCooldown = Math.floor(50 * atkSpeed);
            e.state = 'jump';
        } else {
            // Projectile barrage
            e.attackCooldown = Math.floor(60 * atkSpeed);
            const count = phase === 2 ? 3 : 1;
            for (let i = 0; i < count; i++) {
                setTimeout(() => {
                    if (e.health > 0) {
                        projectiles.push({
                            x: e.x + (e.facing > 0 ? e.w : -16), y: e.y + 10 + i * 15,
                            w: 20, h: 12, vx: e.facing * 6, vy: (i - 1) * 0.5,
                            damage: e.damage, owner: 'enemy', life: 100,
                            color: '#ff2200',
                        });
                    }
                }, i * 150);
            }
        }
    }
    if (e.stateTimer > 0) e.stateTimer--;
}

function drawEnemy(e, cam) {
    if (e.health <= 0) return;
    const sx = e.x - cam.x;
    const sy = e.y - cam.y;

    if (e.invincible > 0 && Math.floor(e.invincible / 2) % 2 === 0) return;

    ctx.save();
    ctx.translate(sx + e.w / 2, sy + e.h / 2);
    if (e.facing < 0) ctx.scale(-1, 1);
    ctx.translate(-e.w / 2, -e.h / 2);

    if (e.type === 'goomba') drawGoomba(e);
    else if (e.type === 'koopa') drawKoopa(e);
    else if (e.type === 'shuriken') drawShurikenEnemy(e);
    else if (e.type === 'brute') drawBrute(e);
    else if (e.type === 'boss') drawBoss(e);

    ctx.restore();

    // Health bar
    if (e.health < e.maxHealth) {
        const barW = e.w + 10;
        const barH = 4;
        const bx = sx + e.w / 2 - barW / 2;
        const by = sy - 10;
        ctx.fillStyle = '#400';
        ctx.fillRect(bx, by, barW, barH);
        ctx.fillStyle = e.isBoss ? '#ff0' : '#f00';
        ctx.fillRect(bx, by, barW * (e.health / e.maxHealth), barH);
    }

    if (e.isBoss) {
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 11px Courier New';
        ctx.textAlign = 'center';
        ctx.fillText(e.type === 'boss' ? 'BOSS' : '', sx + e.w / 2, sy - 14);
    }
}

function drawGoomba(e) {
    // Brown mushroom body
    ctx.fillStyle = '#8B5E3C';
    ctx.beginPath();
    ctx.arc(e.w / 2, 8, 14, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#A0714F';
    ctx.fillRect(4, 8, e.w - 8, e.h - 14);
    // feet
    ctx.fillStyle = '#5a3a20';
    const legOff = Math.sin(e.animFrame) * 3;
    ctx.fillRect(2, e.h - 8 + legOff, 10, 8);
    ctx.fillRect(e.w - 12, e.h - 8 - legOff, 10, 8);
    // eyes
    ctx.fillStyle = '#fff';
    ctx.fillRect(7, 10, 6, 7);
    ctx.fillRect(e.w - 13, 10, 6, 7);
    ctx.fillStyle = '#000';
    ctx.fillRect(10, 12, 3, 4);
    ctx.fillRect(e.w - 10, 12, 3, 4);
    // angry brows
    ctx.fillStyle = '#000';
    ctx.fillRect(6, 8, 8, 2);
    ctx.fillRect(e.w - 14, 8, 8, 2);
}

function drawKoopa(e) {
    // Shell
    ctx.fillStyle = '#20a040';
    ctx.fillRect(4, 12, e.w - 8, 24);
    ctx.fillStyle = '#18803a';
    ctx.fillRect(8, 14, e.w - 16, 20);
    // Head
    ctx.fillStyle = '#e8d870';
    ctx.fillRect(8, 0, 18, 16);
    // Eyes
    ctx.fillStyle = '#fff';
    ctx.fillRect(12, 4, 5, 5);
    ctx.fillRect(20, 4, 5, 5);
    ctx.fillStyle = '#000';
    ctx.fillRect(14, 5, 3, 3);
    ctx.fillRect(22, 5, 3, 3);
    // Legs
    ctx.fillStyle = '#e8d870';
    const lo = Math.sin(e.animFrame * 1.2) * 4;
    ctx.fillRect(6, 34 + lo, 8, 14);
    ctx.fillRect(e.w - 14, 34 - lo, 8, 14);
    // Arms (attack pose)
    if (e.state === 'attack') {
        ctx.fillRect(e.w, 14, 14, 8);
    } else {
        ctx.fillRect(-4, 20, 8, 10);
        ctx.fillRect(e.w - 4, 20, 8, 10);
    }
}

function drawShurikenEnemy(e) {
    // Ninja body
    ctx.fillStyle = '#4a1a6a';
    ctx.fillRect(6, 12, e.w - 12, 26);
    // Head with mask
    ctx.fillStyle = '#333';
    ctx.fillRect(6, 0, e.w - 12, 14);
    // Eyes only visible
    ctx.fillStyle = '#fff';
    ctx.fillRect(10, 4, 5, 4);
    ctx.fillRect(e.w - 15, 4, 5, 4);
    ctx.fillStyle = '#f00';
    ctx.fillRect(12, 5, 2, 2);
    ctx.fillRect(e.w - 13, 5, 2, 2);
    // Legs
    ctx.fillStyle = '#333';
    ctx.fillRect(8, 36, 7, 12);
    ctx.fillRect(e.w - 15, 36, 7, 12);
    // Arms
    ctx.fillRect(-2, 16, 8, 6);
    ctx.fillRect(e.w - 6, 16, 8, 6);
}

function drawBrute(e) {
    // Large body
    ctx.fillStyle = '#555';
    ctx.fillRect(4, 16, e.w - 8, 30);
    // Armor
    ctx.fillStyle = '#777';
    ctx.fillRect(6, 18, e.w - 12, 14);
    ctx.fillStyle = '#999';
    ctx.fillRect(12, 20, e.w - 24, 8);
    // Head
    ctx.fillStyle = '#c9a078';
    ctx.fillRect(10, 0, e.w - 20, 18);
    // Helmet
    ctx.fillStyle = '#555';
    ctx.fillRect(8, -2, e.w - 16, 10);
    // Eyes
    ctx.fillStyle = '#f00';
    ctx.fillRect(16, 8, 4, 4);
    ctx.fillRect(e.w - 20, 8, 4, 4);
    // Legs
    ctx.fillStyle = '#444';
    ctx.fillRect(6, 44, 12, 12);
    ctx.fillRect(e.w - 18, 44, 12, 12);
    // Arms
    ctx.fillStyle = '#666';
    if (e.state === 'attack') {
        ctx.fillRect(e.w - 4, 16, 20, 12);
    } else {
        ctx.fillRect(-8, 20, 12, 16);
        ctx.fillRect(e.w - 4, 20, 12, 16);
    }
}

function drawBoss(e) {
    const phase = e.health < e.maxHealth * 0.5 ? 2 : 1;
    const glow = phase === 2 ? `rgba(255,0,0,${0.3 + Math.sin(Date.now() * 0.005) * 0.2})` : null;

    // Cape
    ctx.fillStyle = '#800';
    ctx.fillRect(-4, 10, e.w + 8, 44);

    // Body
    ctx.fillStyle = '#222';
    ctx.fillRect(6, 14, e.w - 12, 38);

    // Armor plates
    ctx.fillStyle = '#aa0000';
    ctx.fillRect(8, 16, e.w - 16, 10);
    ctx.fillStyle = '#880000';
    ctx.fillRect(10, 28, e.w - 20, 8);

    // Head
    ctx.fillStyle = '#cba080';
    ctx.fillRect(10, 0, e.w - 20, 18);

    // Crown / horns
    ctx.fillStyle = '#ffcc00';
    ctx.fillRect(8, -6, e.w - 16, 8);
    ctx.fillStyle = '#ff4400';
    ctx.fillRect(6, -12, 8, 10);
    ctx.fillRect(e.w - 14, -12, 8, 10);

    // Eyes
    ctx.fillStyle = phase === 2 ? '#ff0' : '#f00';
    ctx.fillRect(16, 5, 6, 5);
    ctx.fillRect(e.w - 22, 5, 6, 5);
    ctx.fillStyle = '#000';
    ctx.fillRect(18, 6, 3, 3);
    ctx.fillRect(e.w - 20, 6, 3, 3);

    // Legs
    ctx.fillStyle = '#333';
    ctx.fillRect(8, 50, 14, 14);
    ctx.fillRect(e.w - 22, 50, 14, 14);

    // Arms
    ctx.fillStyle = '#444';
    if (e.state === 'attack') {
        ctx.fillRect(e.w, 18, 22, 12);
    } else {
        ctx.fillRect(-10, 20, 14, 14);
        ctx.fillRect(e.w - 4, 20, 14, 14);
    }

    // Phase 2 glow
    if (glow) {
        ctx.fillStyle = glow;
        ctx.fillRect(-8, -14, e.w + 16, e.h + 20);
    }
}

// ============================================================
// PROJECTILES
// ============================================================
function updateProjectiles() {
    for (let i = projectiles.length - 1; i >= 0; i--) {
        const p = projectiles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.life--;
        if (p.life <= 0) { projectiles.splice(i, 1); continue; }

        if (p.owner === 'player') {
            enemies.forEach(e => {
                if (e.health <= 0 || e.invincible > 0) return;
                if (rectsOverlap(p, e)) {
                    hurtEnemy(e, p.damage, p.vx > 0 ? 1 : -1);
                    comboCount++;
                    comboTimer = 60;
                    player.energy = Math.min(player.maxEnergy, player.energy + 5);
                    p.life = 0;
                }
            });
        } else if (p.owner === 'enemy') {
            if (rectsOverlap(p, player)) {
                hurtPlayer(p.damage);
                p.life = 0;
            }
        }

        // Remove if off screen
        if (p.x < camera.x - 100 || p.x > camera.x + W + 100) p.life = 0;
    }
    projectiles = projectiles.filter(p => p.life > 0);
}

function drawProjectiles(cam) {
    projectiles.forEach(p => {
        const sx = p.x - cam.x;
        const sy = p.y - cam.y;
        ctx.fillStyle = p.color;
        ctx.fillRect(sx, sy, p.w, p.h);
        // Glow
        ctx.fillStyle = p.color + '44';
        ctx.fillRect(sx - 4, sy - 4, p.w + 8, p.h + 8);
        // Trail
        ctx.fillStyle = p.color + '22';
        ctx.fillRect(sx - p.vx * 2, sy - 2, p.w, p.h + 4);
    });
}

// ============================================================
// COINS
// ============================================================
function updateCoins() {
    for (let i = coins.length - 1; i >= 0; i--) {
        const c = coins[i];
        if (rectsOverlap(player, { x: c.x - 10, y: c.y - 10, w: 20, h: 20 })) {
            score += 50;
            SFX.coin();
            spawnText(c.x, c.y - 10, '+50', '#FFD700');
            spawnParticles(c.x, c.y, 6, '#FFD700', 2, 15);
            coins.splice(i, 1);
        }
    }
}

function drawCoins(cam) {
    coins.forEach(c => {
        const sx = c.x - cam.x;
        const sy = c.y - cam.y;
        const stretch = Math.abs(Math.sin(Date.now() * 0.004 + c.x));
        ctx.fillStyle = '#FFD700';
        ctx.beginPath();
        ctx.ellipse(sx, sy, 8 * stretch, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFA500';
        ctx.beginPath();
        ctx.ellipse(sx, sy, 4 * stretch, 5, 0, 0, Math.PI * 2);
        ctx.fill();
    });
}

// ============================================================
// LEVEL GENERATION
// ============================================================
function generateLevel(levelIdx) {
    const def = LEVEL_DEFS[levelIdx];
    platforms = [];
    enemies = [];
    projectiles = [];
    coins = [];
    hazards = [];
    levelWidth = def.width;
    levelGoalX = levelWidth - 120;
    bossDefeated = false;
    camera.x = 0;
    camera.y = 0;

    player = createPlayer();

    const groundY = H - 60;
    const diff = def.difficulty;

    // Generate platforms
    let px = 250;
    while (px < levelWidth - 300) {
        const platY = groundY - 60 - Math.random() * 160;
        const platW = 80 + Math.random() * 100;
        const moving = Math.random() < diff * 0.08;
        platforms.push({
            x: px, y: platY, w: platW, h: 16,
            color: def.platformColor,
            type: 'solid',
            vx: moving ? (Math.random() > 0.5 ? 1 : -1) : 0,
            moveRange: 80,
            moveOriginX: px,
        });

        // Coin on platform
        if (Math.random() < 0.6) {
            coins.push({ x: px + platW / 2, y: platY - 20 });
        }

        px += 180 + Math.random() * 200;
    }

    // Add some floating coins
    for (let i = 0; i < 10 + diff * 3; i++) {
        coins.push({ x: 200 + Math.random() * (levelWidth - 400), y: groundY - 40 - Math.random() * 200 });
    }

    // Hazards for levels 3+
    if (levelIdx >= 2) {
        for (let hx = 400; hx < levelWidth - 400; hx += 300 + Math.random() * 400) {
            if (Math.random() < diff * 0.15) {
                platforms.push({
                    x: hx, y: groundY - 8, w: 60 + Math.random() * 40, h: 12,
                    color: levelIdx === 3 ? '#ff4400' : '#4488ff',
                    type: 'hazard', damage: 10 + diff * 3,
                });
            }
        }
    }

    // Enemies
    const enemyTypes = [];
    if (diff >= 1) enemyTypes.push('goomba');
    if (diff >= 2) enemyTypes.push('koopa');
    if (diff >= 3) enemyTypes.push('shuriken');
    if (diff >= 4) enemyTypes.push('brute');

    const enemyCount = 5 + diff * 4;
    const spacing = (levelWidth - 600) / enemyCount;
    for (let i = 0; i < enemyCount; i++) {
        const ex = 350 + i * spacing + Math.random() * 80;
        const etype = enemyTypes[Math.floor(Math.random() * enemyTypes.length)];
        const ey = groundY - 50;
        enemies.push(createEnemy(etype, ex, ey, levelIdx));
    }

    // Boss at end
    enemies.push(createEnemy('boss', levelGoalX - 150, groundY - 70, levelIdx));

    // Goal flag / marker
    platforms.push({
        x: levelGoalX, y: groundY - 130, w: 8, h: 130,
        color: '#fff', type: 'deco',
    });
}

// ============================================================
// PLATFORMS UPDATE (moving)
// ============================================================
function updatePlatforms() {
    platforms.forEach(p => {
        if (p.vx) {
            p.x += p.vx;
            if (Math.abs(p.x - p.moveOriginX) > p.moveRange) p.vx *= -1;
        }
    });

    // Hazard collision
    platforms.forEach(plat => {
        if (plat.type === 'hazard' && rectsOverlap(player, plat)) {
            hurtPlayer(plat.damage);
        }
    });
}

function drawPlatforms(cam) {
    platforms.forEach(p => {
        const sx = p.x - cam.x;
        const sy = p.y - cam.y;
        if (sx + p.w < -50 || sx > W + 50) return; // cull

        if (p.type === 'hazard') {
            // Animated hazard
            ctx.fillStyle = p.color;
            ctx.fillRect(sx, sy, p.w, p.h);
            ctx.fillStyle = '#ff0';
            for (let i = 0; i < p.w; i += 12) {
                const flicker = Math.sin(Date.now() * 0.01 + i) * 4;
                ctx.fillRect(sx + i, sy - 6 - flicker, 4, 6 + flicker);
            }
        } else if (p.type === 'deco') {
            // Flag pole
            ctx.fillStyle = p.color;
            ctx.fillRect(sx, sy, p.w, p.h);
            // Flag
            ctx.fillStyle = '#ff0';
            ctx.fillRect(sx + p.w, sy, 30, 20);
            ctx.fillStyle = '#f00';
            ctx.font = 'bold 12px Courier New';
            ctx.fillText('GOAL', sx + p.w + 2, sy + 14);
        } else {
            // Regular platform
            ctx.fillStyle = p.color;
            ctx.fillRect(sx, sy, p.w, p.h);
            // Top highlight
            ctx.fillStyle = 'rgba(255,255,255,0.2)';
            ctx.fillRect(sx, sy, p.w, 3);
            // Brick pattern
            ctx.strokeStyle = 'rgba(0,0,0,0.3)';
            ctx.lineWidth = 1;
            for (let bx = 0; bx < p.w; bx += 20) {
                ctx.strokeRect(sx + bx, sy, 20, p.h);
            }
        }
    });
}

// ============================================================
// BACKGROUND
// ============================================================
function drawBackground(cam, def) {
    // Sky gradient
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, def.bgColor1);
    grad.addColorStop(1, def.bgColor2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Parallax mountains/buildings
    const parallax1 = cam.x * 0.2;
    const parallax2 = cam.x * 0.4;

    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    for (let i = 0; i < 8; i++) {
        const bx = i * 200 - (parallax1 % 200);
        const bh = 80 + Math.sin(i * 2.5) * 50;
        ctx.fillRect(bx, H - 60 - bh, 140, bh);
    }

    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    for (let i = 0; i < 12; i++) {
        const bx = i * 130 - (parallax2 % 130);
        const bh = 40 + Math.sin(i * 1.7) * 30;
        ctx.fillRect(bx, H - 60 - bh, 80, bh);
    }

    // Stars (for dark levels)
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    for (let i = 0; i < 40; i++) {
        const sx = (i * 137 + 50) % W;
        const sy = (i * 89 + 20) % (H - 100);
        const twinkle = Math.sin(Date.now() * 0.002 + i) * 0.5 + 0.5;
        ctx.globalAlpha = twinkle * 0.6;
        ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;

    // Ground
    ctx.fillStyle = def.groundColor;
    ctx.fillRect(0, H - 60, W, 60);
    // Ground detail
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.fillRect(0, H - 60, W, 3);
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    for (let gx = -cam.x % 40; gx < W; gx += 40) {
        ctx.fillRect(gx, H - 57, 20, 2);
    }
}

// ============================================================
// HUD
// ============================================================
function drawHUD() {
    // Health bar
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(14, 14, 204, 22);
    ctx.fillStyle = '#400';
    ctx.fillRect(16, 16, 200, 18);
    const healthPct = player.health / player.maxHealth;
    const hColor = healthPct > 0.5 ? '#0c0' : healthPct > 0.25 ? '#cc0' : '#c00';
    ctx.fillStyle = hColor;
    ctx.fillRect(16, 16, 200 * healthPct, 18);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px Courier New';
    ctx.textAlign = 'left';
    ctx.fillText(`HP ${player.health}/${player.maxHealth}`, 20, 30);

    // Energy bar
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(14, 40, 204, 14);
    ctx.fillStyle = '#003';
    ctx.fillRect(16, 42, 200, 10);
    ctx.fillStyle = player.energy >= player.maxEnergy ? '#ff0' : '#08f';
    ctx.fillRect(16, 42, 200 * (player.energy / player.maxEnergy), 10);
    if (player.energy >= player.maxEnergy) {
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 10px Courier New';
        ctx.fillText('SUPER READY! [X]', 20, 51);
    }

    // Score
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 16px Courier New';
    ctx.textAlign = 'right';
    ctx.fillText(`SCORE: ${score}`, W - 20, 30);

    // Lives
    ctx.textAlign = 'right';
    ctx.fillText(`LIVES: ${'♥'.repeat(lives)}`, W - 20, 50);

    // Level name
    ctx.textAlign = 'center';
    ctx.font = 'bold 13px Courier New';
    ctx.fillStyle = '#ccc';
    ctx.fillText(`Level ${currentLevel + 1}: ${LEVEL_DEFS[currentLevel].name}`, W / 2, 24);

    // Combo display
    if (comboCount > 1 && comboTimer > 0) {
        const comboAlpha = comboTimer / 60;
        ctx.globalAlpha = comboAlpha;
        ctx.fillStyle = '#ff0';
        ctx.font = `bold ${20 + comboCount * 2}px Courier New`;
        ctx.textAlign = 'center';
        ctx.fillText(`${comboCount}x COMBO!`, W / 2, 80);
        ctx.globalAlpha = 1;
    }

    // Boss health bar
    const boss = enemies.find(e => e.isBoss && e.health > 0);
    if (boss && Math.abs(boss.x - player.x) < 500) {
        const bw = 300;
        ctx.fillStyle = 'rgba(0,0,0,0.7)';
        ctx.fillRect(W / 2 - bw / 2 - 2, H - 40, bw + 4, 24);
        ctx.fillStyle = '#400';
        ctx.fillRect(W / 2 - bw / 2, H - 38, bw, 20);
        ctx.fillStyle = '#ff0';
        ctx.fillRect(W / 2 - bw / 2, H - 38, bw * (boss.health / boss.maxHealth), 20);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 12px Courier New';
        ctx.textAlign = 'center';
        ctx.fillText('BOSS', W / 2, H - 24);
    }
}

// ============================================================
// MENU SCREENS
// ============================================================
function drawMenu() {
    // Background
    ctx.fillStyle = '#0a0a1a';
    ctx.fillRect(0, 0, W, H);

    // Animated background particles
    for (let i = 0; i < 30; i++) {
        const px = (Date.now() * 0.02 * (i % 3 + 1) + i * 137) % W;
        const py = (Date.now() * 0.01 * (i % 2 + 1) + i * 89) % H;
        ctx.fillStyle = `rgba(255,${100 + i * 5},0,${0.1 + Math.sin(Date.now() * 0.002 + i) * 0.1})`;
        ctx.fillRect(px, py, 3, 3);
    }

    // Title
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff4444';
    ctx.font = 'bold 52px Courier New';
    const titleY = 140;
    ctx.fillText('MARIO FIGHTER', W / 2, titleY);
    ctx.fillStyle = '#ffcc00';
    ctx.font = 'bold 22px Courier New';
    ctx.fillText('Street Brawler Platformer', W / 2, titleY + 35);

    // Animated character
    const charY = titleY + 90;
    const bounce = Math.sin(Date.now() * 0.004) * 5;
    drawMiniCharacter(W / 2 - 100, charY + bounce, 1);
    drawMiniEnemy(W / 2 + 60, charY - bounce);

    // VS text
    ctx.fillStyle = '#ff0';
    ctx.font = 'bold 30px Courier New';
    ctx.fillText('VS', W / 2, charY + 30);

    // Menu options
    const options = ['START GAME', 'LEVEL SELECT'];
    options.forEach((opt, i) => {
        const oy = 360 + i * 45;
        ctx.fillStyle = menuSelection === i ? '#ff4444' : '#888';
        ctx.font = `bold ${menuSelection === i ? 22 : 18}px Courier New`;
        ctx.fillText((menuSelection === i ? '> ' : '  ') + opt + (menuSelection === i ? ' <' : ''), W / 2, oy);
    });

    // Instructions
    ctx.fillStyle = '#555';
    ctx.font = '13px Courier New';
    ctx.fillText('Arrow Keys to select, Enter to confirm', W / 2, 470);
    ctx.fillText('WASD/Arrows: Move | J: Punch | K: Kick | L: Hadouken | X: Super', W / 2, 495);
}

function drawMiniCharacter(x, y, facing) {
    ctx.fillStyle = '#dd1111';
    ctx.fillRect(x, y, 28, 8);
    ctx.fillStyle = '#ffcc99';
    ctx.fillRect(x + 4, y + 8, 20, 14);
    ctx.fillStyle = '#cc2222';
    ctx.fillRect(x + 2, y + 22, 24, 18);
    ctx.fillStyle = '#2244aa';
    ctx.fillRect(x + 4, y + 40, 10, 14);
    ctx.fillRect(x + 16, y + 40, 10, 14);
}

function drawMiniEnemy(x, y) {
    ctx.fillStyle = '#ffcc00';
    ctx.fillRect(x + 4, y, 24, 8);
    ctx.fillStyle = '#cc0000';
    ctx.fillRect(x, y - 8, 8, 10);
    ctx.fillRect(x + 24, y - 8, 8, 10);
    ctx.fillStyle = '#222';
    ctx.fillRect(x + 2, y + 8, 28, 34);
    ctx.fillStyle = '#800';
    ctx.fillRect(x - 4, y + 4, 40, 40);
    ctx.fillStyle = '#f00';
    ctx.fillRect(x + 8, y + 12, 5, 5);
    ctx.fillRect(x + 20, y + 12, 5, 5);
}

function drawLevelSelect() {
    ctx.fillStyle = '#0a0a1a';
    ctx.fillRect(0, 0, W, H);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 32px Courier New';
    ctx.fillText('SELECT LEVEL', W / 2, 60);

    LEVEL_DEFS.forEach((def, i) => {
        const oy = 110 + i * 78;
        const selected = menuSelection === i;
        // Box
        ctx.fillStyle = selected ? 'rgba(255,68,68,0.2)' : 'rgba(255,255,255,0.05)';
        ctx.fillRect(W / 2 - 280, oy, 560, 65);
        ctx.strokeStyle = selected ? '#ff4444' : '#444';
        ctx.lineWidth = 2;
        ctx.strokeRect(W / 2 - 280, oy, 560, 65);
        // Level name
        ctx.fillStyle = selected ? '#ff4444' : '#aaa';
        ctx.font = `bold ${selected ? 20 : 17}px Courier New`;
        ctx.textAlign = 'left';
        ctx.fillText(`Level ${i + 1}: ${def.name}`, W / 2 - 260, oy + 28);
        // Difficulty stars
        ctx.fillStyle = '#ffcc00';
        ctx.font = '14px Courier New';
        ctx.fillText('Difficulty: ' + '★'.repeat(def.difficulty) + '☆'.repeat(5 - def.difficulty), W / 2 - 260, oy + 50);
        // Description
        ctx.fillStyle = '#888';
        ctx.textAlign = 'right';
        ctx.font = '12px Courier New';
        ctx.fillText(def.description, W / 2 + 260, oy + 50);
    });

    ctx.textAlign = 'center';
    ctx.fillStyle = '#555';
    ctx.font = '13px Courier New';
    ctx.fillText('Up/Down to select, Enter to play, Escape for menu', W / 2, H - 30);
}

function drawGameOver() {
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.fillRect(0, 0, W, H);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff0000';
    ctx.font = 'bold 56px Courier New';
    ctx.fillText('GAME OVER', W / 2, H / 2 - 40);

    ctx.fillStyle = '#fff';
    ctx.font = 'bold 22px Courier New';
    ctx.fillText(`Final Score: ${score}`, W / 2, H / 2 + 20);

    ctx.fillStyle = '#aaa';
    ctx.font = '16px Courier New';
    ctx.fillText('Press Enter to return to menu', W / 2, H / 2 + 70);
}

function drawVictory() {
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(0, 0, W, H);

    // Firework particles
    for (let i = 0; i < 20; i++) {
        const fx = (Date.now() * 0.03 + i * 200) % W;
        const fy = (Math.sin(Date.now() * 0.002 + i * 3) + 1) * H / 3;
        ctx.fillStyle = `hsl(${(Date.now() * 0.1 + i * 40) % 360}, 100%, 60%)`;
        ctx.fillRect(fx, fy, 4, 4);
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFD700';
    ctx.font = 'bold 48px Courier New';
    ctx.fillText('VICTORY!', W / 2, H / 2 - 60);

    ctx.fillStyle = '#fff';
    ctx.font = 'bold 24px Courier New';
    ctx.fillText('You defeated the Dark King!', W / 2, H / 2 - 10);

    ctx.font = 'bold 28px Courier New';
    ctx.fillStyle = '#0f0';
    ctx.fillText(`Final Score: ${score}`, W / 2, H / 2 + 40);

    ctx.fillStyle = '#aaa';
    ctx.font = '16px Courier New';
    ctx.fillText('Press Enter to return to menu', W / 2, H / 2 + 90);
}

function drawLevelComplete() {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(0, 0, W, H);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#0f0';
    ctx.font = 'bold 44px Courier New';
    ctx.fillText('LEVEL COMPLETE!', W / 2, H / 2 - 30);

    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px Courier New';
    ctx.fillText(`Score: ${score}`, W / 2, H / 2 + 20);
    ctx.fillText(`Level ${currentLevel + 1} cleared!`, W / 2, H / 2 + 50);
}

// ============================================================
// UTILITY
// ============================================================
function rectsOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

// ============================================================
// MAIN GAME LOOP
// ============================================================
function update() {
    switch (gameState) {
        case 'menu':
            if (wasPressed('ArrowUp') || wasPressed('KeyW')) { menuSelection = (menuSelection - 1 + 2) % 2; SFX.menuSelect(); }
            if (wasPressed('ArrowDown') || wasPressed('KeyS')) { menuSelection = (menuSelection + 1) % 2; SFX.menuSelect(); }
            if (wasPressed('Enter') || wasPressed('Space')) {
                SFX.menuSelect();
                if (menuSelection === 0) {
                    currentLevel = 0; score = 0; lives = 3;
                    generateLevel(0);
                    gameState = 'playing';
                } else {
                    menuSelection = 0;
                    gameState = 'levelSelect';
                }
            }
            break;

        case 'levelSelect':
            if (wasPressed('ArrowUp') || wasPressed('KeyW')) { menuSelection = (menuSelection - 1 + 5) % 5; SFX.menuSelect(); }
            if (wasPressed('ArrowDown') || wasPressed('KeyS')) { menuSelection = (menuSelection + 1) % 5; SFX.menuSelect(); }
            if (wasPressed('Enter') || wasPressed('Space')) {
                SFX.menuSelect();
                currentLevel = menuSelection; score = 0; lives = 3;
                generateLevel(currentLevel);
                gameState = 'playing';
            }
            if (wasPressed('Escape')) { menuSelection = 0; gameState = 'menu'; }
            break;

        case 'playing':
            updatePlayer(player, 1);
            enemies.forEach(e => updateEnemy(e));
            updateProjectiles();
            updatePlatforms();
            updateCoins();
            updateParticles();
            updateCamera(player, levelWidth);
            if (wasPressed('Escape')) gameState = 'paused';
            break;

        case 'paused':
            if (wasPressed('Escape') || wasPressed('Enter')) gameState = 'playing';
            break;

        case 'levelComplete':
            levelTransitionTimer--;
            updateParticles();
            if (levelTransitionTimer <= 0) {
                currentLevel++;
                if (currentLevel >= 5) {
                    gameState = 'victory';
                } else {
                    generateLevel(currentLevel);
                    gameState = 'playing';
                }
            }
            break;

        case 'gameOver':
            if (wasPressed('Enter')) { menuSelection = 0; gameState = 'menu'; }
            break;

        case 'victory':
            updateParticles();
            if (wasPressed('Enter')) { menuSelection = 0; gameState = 'menu'; }
            break;
    }
}

function render() {
    ctx.clearRect(0, 0, W, H);

    const shake = getShakeOffset();
    ctx.save();
    ctx.translate(shake.x, shake.y);

    switch (gameState) {
        case 'menu':
            drawMenu();
            break;
        case 'levelSelect':
            drawLevelSelect();
            break;
        case 'playing':
        case 'paused':
        case 'levelComplete':
            drawBackground(camera, LEVEL_DEFS[currentLevel]);
            drawPlatforms(camera);
            drawCoins(camera);
            enemies.forEach(e => drawEnemy(e, camera));
            drawPlayer(player, camera);
            drawProjectiles(camera);
            drawParticles(camera);
            drawHUD();
            if (gameState === 'paused') {
                ctx.fillStyle = 'rgba(0,0,0,0.5)';
                ctx.fillRect(0, 0, W, H);
                ctx.fillStyle = '#fff';
                ctx.font = 'bold 40px Courier New';
                ctx.textAlign = 'center';
                ctx.fillText('PAUSED', W / 2, H / 2);
                ctx.font = '18px Courier New';
                ctx.fillText('Press ESC or Enter to resume', W / 2, H / 2 + 40);
            }
            if (gameState === 'levelComplete') drawLevelComplete();
            break;
        case 'gameOver':
            drawBackground(camera, LEVEL_DEFS[currentLevel]);
            drawPlatforms(camera);
            drawGameOver();
            break;
        case 'victory':
            drawVictory();
            drawParticles({ x: 0, y: 0 });
            break;
    }

    ctx.restore();
}

function gameLoop() {
    clearJustPressed();
    update();
    render();
    requestAnimationFrame(gameLoop);
}

// Start the game
gameLoop();
