// 游戏配置
const config = {
    width: window.innerWidth,
    height: window.innerHeight,
    worldWidth: 3000,
    worldHeight: 3000
};

// 加载状态
const loadingState = {
    audioReady: false,
    musicScanned: false,
    gameReady: false,
    allReady: false
};

// 摄像机
const camera = {
    x: 0,
    y: 0
};

// 画布设置
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
canvas.width = config.width;
canvas.height = config.height;

// 窗口大小调整处理
function resizeCanvas() {
    const oldWidth = canvas.width;
    const oldHeight = canvas.height;
    
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    config.width = canvas.width;
    config.height = canvas.height;
    
    console.log(`Canvas resized: ${oldWidth}x${oldHeight} -> ${canvas.width}x${canvas.height}`);
}

// 监听窗口大小变化
window.addEventListener('resize', resizeCanvas);

// 监听全屏变化
document.addEventListener('fullscreenchange', () => {
    setTimeout(resizeCanvas, 100); // 延迟调整以确保全屏完成
});

document.addEventListener('webkitfullscreenchange', () => {
    setTimeout(resizeCanvas, 100);
});

document.addEventListener('mozfullscreenchange', () => {
    setTimeout(resizeCanvas, 100);
});

// 游戏状态
const gameState = {
    player: null,
    enemies: [],
    particles: [],
    shockwaveParticles: [],
    expOrbs: [],
    projectiles: [], // 敌人子弹
    backgroundParticles: [], // 背景粒子
    mouseWorldX: 0, // 鼠标世界坐标
    mouseWorldY: 0,
    exp: 0,
    level: 1,
    time: 0,
    running: false,
    paused: false,
    lives: 3,
    maxLives: 3,
    // 死亡状态
    isDying: false,
    // 训练模式
    trainingMode: false,
    trainingEnemy: null, // 'eliteDasher', 'basic', 'mixed'
    autoParry: false, // 自动振刀（仅训练模式）
    // 统计数据
    stats: {
        killCount: 0,
        totalDamage: 0,
        meleeHits: 0,
        laserHits: 0,
        criticalHits: 0,
        damageTaken: 0,
        expCollected: 0,
        itemsPurchased: 0
    },
    isReviving: false,
    reviveProgress: 0,
    timeScale: 1,
    shockwaveRadius: 0,
    shockwaveActive: false,
    shockwaveTriggered: false,
    canControl: true,
    cameraShake: { x: 0, y: 0 },
    lastHitDirection: { x: 0, y: 0 },
    deathShake: 0,
    screenShake: 0,
    killShake: 0,
    invincibleFrames: 0,
    killStreak: 0,
    criticalReady: false,
    criticalActive: false,
    criticalDuration: 0,
    // 波次系统
    wave: 1,
    waveTime: 60,
    waveTimer: 0,
    waveClearing: false,
    waveClearProgress: 0,
    waveResting: false, // 中场休息
    // 商店系统
    shopOpen: false,
    shopItems: [],
    shopRefreshCount: 0,
    shopRefreshCost: 0,
    shopOrb: null, // 商店光球
    // 玩家升级属性
    playerUpgrades: {
        meleeRangeBonus: 0,
        criticalThreshold: 5,
        moveSpeedBonus: 0,
        chargeSpeedBonus: 0,
        hasShield: false,
        shieldActive: false,
        satellites: [] // 卫星数组
    },
    // 延迟效果系统
    delayedEffects: []
};

// 玩家类
class Player {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.size = 23.96;
        this.speed = 1.5;
        this.health = 100;
        this.maxHealth = 100;
        this.color = '#00ff88';
        
        // 攻击属性（简化）
        this.meleeRange = 150; // 增加攻击范围从100到150
        this.meleeDamage = 5; // 增加伤害从3到5
        this.meleeCooldown = 0;
        this.meleeMaxCooldown = 45; // 攻击间隔0.75秒（从0.5秒增加）
        this.attackAnimProgress = 0; // 刀光动画进度
        this.attackAnimFrame = 0;
        this.attackAngle = 0; // 攻击角度
        this.attackTrails = []; // 攻击拖尾粒子
        this.glowIntensity = 15;
        this.shatterPieces = [];
        
        // 激光蓄力系统
        this.isCharging = false;
        this.chargeTime = 0;
        this.maxChargeTime = 240; // 4秒
        this.chargingAngle = 0;
        this.laserFiring = false;
        this.laserDuration = 0;
        this.laserMaxDuration = 30; // 0.5秒
    }

    update(keys) {
        // 复活时禁止操作
        if (!gameState.canControl) return;
        
        // 应用移动速度加成
        const finalSpeed = this.speed * (1 + gameState.playerUpgrades.moveSpeedBonus);
        
        // 蓄力时无法移动，但可以转向
        if (!this.isCharging) {
            if (keys['w'] || keys['ArrowUp']) this.y -= finalSpeed;
            if (keys['s'] || keys['ArrowDown']) this.y += finalSpeed;
            if (keys['a'] || keys['ArrowLeft']) this.x -= finalSpeed;
            if (keys['d'] || keys['ArrowRight']) this.x += finalSpeed;
        }

        // 世界边界限制
        this.x = Math.max(this.size, Math.min(config.worldWidth - this.size, this.x));
        this.y = Math.max(this.size, Math.min(config.worldHeight - this.size, this.y));
        
        // 更新近战冷却
        if (this.meleeCooldown > 0) this.meleeCooldown--;
        
        // 更新刀光动画（延长动画时间）
        if (this.attackAnimProgress > 0) {
            this.attackAnimProgress -= 0.035; // 从0.06减少到0.035，动画更慢
            if (this.attackAnimProgress < 0) this.attackAnimProgress = 0;
        }
        
        // 更新攻击拖尾粒子
        for (let i = this.attackTrails.length - 1; i >= 0; i--) {
            const trail = this.attackTrails[i];
            trail.life--;
            trail.alpha = trail.life / trail.maxLife;
            trail.radius += 2;
            
            if (trail.life <= 0) {
                this.attackTrails.splice(i, 1);
            }
        }
        
        // 更新攻击动画帧
        if (this.attackAnimFrame > 0) {
            this.attackAnimFrame--;
        }
        
        // 更新激光发射
        if (this.laserFiring) {
            this.laserDuration--;
            if (this.laserDuration <= 0) {
                this.laserFiring = false;
            }
        }
        
        // 发光脉动（随音乐节奏）
        let baseGlow = 15;
        if (typeof getMidIntensity === 'function') {
            const midIntensity = getMidIntensity();
            baseGlow += midIntensity * 10;
        }
        this.glowIntensity = baseGlow + Math.sin(Date.now() * 0.003) * 5;
    }

    draw() {
        const screenPos = worldToScreen(this.x, this.y);
        
        // 计算朝向鼠标的角度
        const worldMouse = screenToWorld(mouse.x, mouse.y);
        const angle = Math.atan2(worldMouse.y - this.y, worldMouse.x - this.x);
        
        // 蓄力时使用蓄力角度
        const drawAngle = this.isCharging ? this.chargingAngle : angle;
        
        ctx.save();
        ctx.translate(screenPos.x, screenPos.y);
        ctx.rotate(drawAngle);
        
        // 无敌时闪烁效果
        if (gameState.invincibleFrames > 0) {
            const blinkSpeed = 4;
            if (Math.floor(gameState.invincibleFrames / blinkSpeed) % 2 === 0) {
                ctx.globalAlpha = 0.5;
            }
        }
        
        // 攻击时的抖动效果
        if (this.attackAnimFrame > 0) {
            const shake = (this.attackAnimFrame / 10) * 3;
            ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
        }
        
        // 蓄力时的发光效果
        let glowColor = '#ffffff';
        let glowIntensity = this.glowIntensity;
        
        if (this.isCharging) {
            const chargeProgress = this.chargeTime / this.maxChargeTime;
            if (chargeProgress < 0.5) {
                glowColor = '#00ffff'; // 青色
                glowIntensity = 20 + chargeProgress * 40;
            } else if (chargeProgress < 0.75) {
                glowColor = '#ff00ff'; // 紫色
                glowIntensity = 40 + (chargeProgress - 0.5) * 80;
            } else {
                glowColor = '#ffff00'; // 黄色
                glowIntensity = 60 + (chargeProgress - 0.75) * 120;
            }
        }
        
        // 发光白色箭头框架
        ctx.strokeStyle = this.isCharging ? glowColor : '#ffffff';
        ctx.lineWidth = 2.5;
        ctx.shadowBlur = glowIntensity;
        ctx.shadowColor = glowColor;
        
        // 主箭头轮廓
        ctx.beginPath();
        ctx.moveTo(this.size, 0);
        ctx.lineTo(-this.size * 0.6, -this.size * 0.7);
        ctx.lineTo(-this.size * 0.3, 0);
        ctx.lineTo(-this.size * 0.6, this.size * 0.7);
        ctx.closePath();
        ctx.stroke();
        
        // 内部细节线条
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(this.size * 0.6, 0);
        ctx.lineTo(-this.size * 0.2, 0);
        ctx.stroke();
        
        // 侧翼装饰框架
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-this.size * 0.4, -this.size * 0.4);
        ctx.lineTo(-this.size * 0.7, -this.size * 0.5);
        ctx.lineTo(-this.size * 0.5, -this.size * 0.2);
        ctx.stroke();
        
        ctx.beginPath();
        ctx.moveTo(-this.size * 0.4, this.size * 0.4);
        ctx.lineTo(-this.size * 0.7, this.size * 0.5);
        ctx.lineTo(-this.size * 0.5, this.size * 0.2);
        ctx.stroke();
        
        // 尾部小点装饰
        ctx.fillStyle = this.isCharging ? glowColor : '#ffffff';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(-this.size * 0.5, 0, 2, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.restore();
        
        // 绘制刀光（攻击时显示）
        if (this.attackAnimProgress > 0) {
            this.drawSlashEffect(screenPos, angle);
        }
        
        // 绘制蓄力指示器
        if (this.isCharging) {
            this.drawChargeIndicator(screenPos);
        }
        
        // 绘制激光
        if (this.laserFiring) {
            this.drawLaser(screenPos, this.chargingAngle);
        }
    }
    
    drawSlashEffect(screenPos, angle) {
        const progress = this.attackAnimProgress;
        
        ctx.save();
        ctx.translate(screenPos.x, screenPos.y);
        ctx.rotate(angle);
        
        // 120度扇形攻击动画
        const arcProgress = 1 - progress;
        const attackArc = Math.PI * 2 / 3; // 120度
        const startAngle = -attackArc / 2;
        const endAngle = attackArc / 2;
        
        // 动画扫过效果
        const currentStartAngle = startAngle;
        const currentEndAngle = startAngle + (endAngle - startAngle) * arcProgress;
        
        const radius = this.meleeRange + gameState.playerUpgrades.meleeRangeBonus;
        
        // 暴击时的特殊效果
        const isCritical = gameState.criticalActive;
        const criticalScale = isCritical ? 2 : 1;
        const criticalRadius = radius * criticalScale;
        
        // 绘制攻击拖尾
        for (const trail of this.attackTrails) {
            ctx.globalAlpha = trail.alpha * 0.6;
            ctx.strokeStyle = trail.color;
            ctx.lineWidth = 8;
            ctx.shadowBlur = 20;
            ctx.shadowColor = trail.color;
            
            ctx.beginPath();
            ctx.arc(0, 0, trail.radius, trail.startAngle, trail.endAngle);
            ctx.stroke();
        }
        
        // 多层刀光效果 - 纯色版本
        const slashColor = isCritical ? '#ffff00' : '#00ffff';
        
        for (let i = 0; i < (isCritical ? 8 : 6); i++) {
            const alpha = (1 - progress) * (0.9 - i * 0.08);
            const offset = i * 10;
            
            ctx.globalAlpha = alpha;
            ctx.strokeStyle = slashColor;
            ctx.lineWidth = (isCritical ? 25 : 15) - i * 2;
            ctx.shadowBlur = (isCritical ? 60 : 40) + i * 15;
            ctx.shadowColor = slashColor;
            
            ctx.beginPath();
            ctx.arc(0, 0, criticalRadius - offset, currentStartAngle, currentEndAngle);
            ctx.stroke();
        }
        
        // 刀尖粒子效果
        if (progress > 0.5) {
            const particleCount = isCritical ? 20 : 12;
            for (let i = 0; i < particleCount; i++) {
                const particleAngle = currentStartAngle + (currentEndAngle - currentStartAngle) * (i / particleCount);
                const px = Math.cos(particleAngle) * criticalRadius;
                const py = Math.sin(particleAngle) * criticalRadius;
                
                ctx.globalAlpha = (1 - progress) * 0.9;
                ctx.fillStyle = '#ffffff';
                ctx.shadowBlur = isCritical ? 30 : 25;
                ctx.shadowColor = slashColor;
                ctx.beginPath();
                ctx.arc(px, py, isCritical ? 6 : 5, 0, Math.PI * 2);
                ctx.fill();
            }
        }
        
        // 扇形光晕效果
        ctx.globalAlpha = (1 - progress) * (isCritical ? 0.5 : 0.35);
        const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, criticalRadius);
        gradient.addColorStop(0, isCritical ? 'rgba(255, 255, 0, 0.6)' : 'rgba(0, 255, 255, 0.4)');
        gradient.addColorStop(0.5, isCritical ? 'rgba(255, 255, 0, 0.3)' : 'rgba(0, 255, 255, 0.2)');
        gradient.addColorStop(1, 'rgba(0, 255, 255, 0)');
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(0, 0, criticalRadius, currentStartAngle, currentEndAngle);
        ctx.lineTo(0, 0);
        ctx.closePath();
        ctx.fill();
        
        // 边缘光线效果
        if (progress > 0.7) {
            ctx.globalAlpha = (1 - progress) * 0.8;
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 3;
            ctx.shadowBlur = 30;
            ctx.shadowColor = slashColor;
            
            // 起始边缘
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(currentStartAngle) * criticalRadius, Math.sin(currentStartAngle) * criticalRadius);
            ctx.stroke();
            
            // 结束边缘
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(currentEndAngle) * criticalRadius, Math.sin(currentEndAngle) * criticalRadius);
            ctx.stroke();
        }
        
        ctx.restore();
    }
    
    drawChargeIndicator(screenPos) {
        const chargeProgress = this.chargeTime / this.maxChargeTime;
        
        ctx.save();
        ctx.translate(screenPos.x, screenPos.y);
        
        // 蓄力圆环
        const radius = 40;
        const colors = ['#00ffff', '#ff00ff', '#ffff00'];
        let colorIndex = 0;
        let ringIntensity = 20;
        
        if (chargeProgress < 0.5) {
            colorIndex = 0;
            ringIntensity = 20 + chargeProgress * 40;
        } else if (chargeProgress < 0.75) {
            colorIndex = 1;
            ringIntensity = 40 + (chargeProgress - 0.5) * 80;
        } else {
            colorIndex = 2;
            ringIntensity = 60 + (chargeProgress - 0.75) * 120;
        }
        
        // 外圈
        ctx.strokeStyle = colors[colorIndex];
        ctx.lineWidth = 4;
        ctx.shadowBlur = ringIntensity;
        ctx.shadowColor = colors[colorIndex];
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2 * chargeProgress);
        ctx.stroke();
        
        // 内圈脉动
        const pulseRadius = radius - 10 + Math.sin(Date.now() * 0.01) * 5;
        ctx.globalAlpha = 0.5;
        ctx.beginPath();
        ctx.arc(0, 0, pulseRadius, 0, Math.PI * 2);
        ctx.stroke();
        
        // 能量粒子
        for (let i = 0; i < 8; i++) {
            const angle = (Math.PI * 2 * i) / 8 + Date.now() * 0.003;
            const px = Math.cos(angle) * radius;
            const py = Math.sin(angle) * radius;
            
            ctx.globalAlpha = 0.8;
            ctx.fillStyle = colors[colorIndex];
            ctx.shadowBlur = 15;
            ctx.beginPath();
            ctx.arc(px, py, 3, 0, Math.PI * 2);
            ctx.fill();
        }
        
        ctx.restore();
    }
    
    drawLaser(screenPos, angle) {
        const chargeLevel = this.laserLevel || 1;
        // 激光延伸到地图边界
        const laserLength = Math.max(config.worldWidth, config.worldHeight) * 2;
        const fadeProgress = this.laserDuration / this.laserMaxDuration;
        
        ctx.save();
        ctx.translate(screenPos.x, screenPos.y);
        ctx.rotate(angle);
        
        // 根据蓄力等级设置参数
        let width, color, intensity, layers;
        if (chargeLevel === 1) {
            width = 15;
            color = '#00ffff';
            intensity = 40;
            layers = 3;
        } else if (chargeLevel === 2) {
            width = 25;
            color = '#ff00ff';
            intensity = 60;
            layers = 5;
        } else {
            width = 40;
            color = '#ffff00';
            intensity = 100;
            layers = 7;
        }
        
        // 多层激光效果
        for (let i = 0; i < layers; i++) {
            const layerWidth = width - i * (width / layers);
            const alpha = fadeProgress * (0.8 - i * 0.1);
            
            ctx.globalAlpha = alpha;
            ctx.strokeStyle = color;
            ctx.lineWidth = layerWidth;
            ctx.shadowBlur = intensity + i * 20;
            ctx.shadowColor = color;
            
            ctx.beginPath();
            ctx.moveTo(this.size, 0);
            ctx.lineTo(laserLength, 0);
            ctx.stroke();
        }
        
        // 激光头部光球
        ctx.globalAlpha = fadeProgress * 0.9;
        const gradient = ctx.createRadialGradient(this.size, 0, 0, this.size, 0, width * 2);
        gradient.addColorStop(0, color);
        gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(this.size, 0, width * 2, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.restore();
    }
    
}

// 敌人类型配置
const enemyTypes = {
    basic: {
        name: '基础型',
        size: 12, // 基准体型
        health: 3,
        color: '#ff3366',
        speed: 1,
        shape: 'arrow',
        damage: 0.5
    },
    fast: {
        name: '快速型',
        size: 24, // 2倍基础体型（绿色三角形）
        health: 2,
        color: '#00ff88',
        speed: 1.5,
        shape: 'triangle',
        damage: 0.5
    },
    tank: {
        name: '坦克型',
        size: 36, // 1.5倍快速型（橙色正方形）
        health: 12,
        color: '#ffaa00',
        speed: 0.6,
        shape: 'square',
        damage: 0.8
    },
    sniper: {
        name: '狙击型',
        size: 10,
        health: 2,
        color: '#00ffff',
        speed: 0.8,
        shape: 'diamond',
        damage: 0.5,
        canShoot: true,
        shootCooldown: 240, // 4秒射击一次
        shootRange: 500
    },
    brute: {
        name: '蛮力型',
        size: 36, // 与坦克同体型（紫色远程）
        health: 20,
        color: '#aa00ff',
        speed: 0.4,
        shape: 'triangle',
        damage: 2.0
    },
    shooter: {
        name: '射手型',
        size: 36, // 与坦克同体型（紫色远程）
        health: 4,
        color: '#aa00ff',
        speed: 0.3,
        shape: 'diamond',
        damage: 0.5,
        canShoot: true,
        shootCooldown: 180, // 3秒射击一次
        shootRange: 400
    },
    artillery: {
        name: '炮手型',
        size: 36, // 与坦克同体型
        health: 6,
        color: '#ff6600',
        speed: 0.2,
        shape: 'square',
        damage: 0.5,
        canShoot: true,
        shootCooldown: 150, // 2.5秒射击一次
        shootRange: 450
    },
    ranger: {
        name: '游侠型',
        size: 11,
        health: 3,
        color: '#00aaff',
        speed: 0.9,
        shape: 'arrow',
        damage: 0.5,
        canShoot: true,
        shootCooldown: 200, // 3.3秒射击一次
        shootRange: 350
    },
    eliteDasher: {
        name: '精英冲刺者',
        size: 24, // 和玩家一样大小（玩家23.96）
        health: 15,
        color: '#888888', // 灰色
        speed: 0.5,
        shape: 'arrow',
        damage: 5.0, // 高伤害
        isElite: true
    }
};

// 敌人类
class Enemy {
    constructor(x, y, speed = 1, type = 'basic') {
        this.x = x;
        this.y = y;
        this.type = enemyTypes[type];
        this.typeName = type;
        this.size = this.type.size;
        this.speed = speed * this.type.speed;
        this.health = this.type.health;
        this.maxHealth = this.type.health;
        this.color = this.type.color;
        this.shape = this.type.shape;
        this.damage = this.type.damage;
        this.glowIntensity = 0;
        
        // 射击相关
        this.canShoot = this.type.canShoot || false;
        this.shootCooldown = 0;
        this.shootMaxCooldown = this.type.shootCooldown || 180;
        this.shootRange = this.type.shootRange || 400;
    }

    update(player) {
        const dx = player.x - this.x;
        const dy = player.y - this.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        
        // 射手型敌人行为
        if (this.canShoot) {
            // 保持距离
            if (dist < this.shootRange * 0.7) {
                // 太近了，后退
                this.x -= (dx / dist) * this.speed;
                this.y -= (dy / dist) * this.speed;
            } else if (dist > this.shootRange) {
                // 太远了，靠近
                this.x += (dx / dist) * this.speed;
                this.y += (dy / dist) * this.speed;
            }
            
            // 射击冷却
            this.shootCooldown--;
            if (this.shootCooldown <= 0 && dist < this.shootRange) {
                this.shoot(player);
                this.shootCooldown = this.shootMaxCooldown;
            }
        } else {
            // 普通敌人直接追击
            this.x += (dx / dist) * this.speed;
            this.y += (dy / dist) * this.speed;
        }
    }
    
    shoot(player) {
        const angle = Math.atan2(player.y - this.y, player.x - this.x);
        gameState.projectiles.push(new EnemyProjectile(this.x, this.y, angle, this.color));
    }

    draw() {
        const screenPos = worldToScreen(this.x, this.y);
        
        // 计算朝向玩家的角度
        const angle = Math.atan2(gameState.player.y - this.y, gameState.player.x - this.x);
        
        ctx.save();
        ctx.translate(screenPos.x, screenPos.y);
        ctx.rotate(angle);
        
        // 赛博朋克荧光效果
        ctx.strokeStyle = this.color;
        ctx.lineWidth = 2;
        ctx.shadowBlur = 15;
        ctx.shadowColor = this.color;
        
        // 根据形状绘制
        switch(this.shape) {
            case 'arrow':
                // 箭头形状
                ctx.beginPath();
                ctx.moveTo(this.size * 0.8, 0);
                ctx.lineTo(-this.size * 0.5, -this.size * 0.6);
                ctx.lineTo(-this.size * 0.2, 0);
                ctx.lineTo(-this.size * 0.5, this.size * 0.6);
                ctx.closePath();
                ctx.stroke();
                
                // 游侠型特殊标记
                if (this.canShoot) {
                    ctx.lineWidth = 1.5;
                    ctx.beginPath();
                    ctx.moveTo(this.size * 0.3, 0);
                    ctx.lineTo(-this.size * 0.1, 0);
                    ctx.stroke();
                    
                    // 瞄准标记
                    ctx.beginPath();
                    ctx.arc(this.size * 0.5, 0, this.size * 0.2, 0, Math.PI * 2);
                    ctx.stroke();
                }
                break;
                
            case 'triangle':
                // 三角形
                ctx.beginPath();
                ctx.moveTo(this.size, 0);
                ctx.lineTo(-this.size * 0.5, -this.size * 0.866);
                ctx.lineTo(-this.size * 0.5, this.size * 0.866);
                ctx.closePath();
                ctx.stroke();
                
                // 蛮力型内部线条
                if (this.typeName === 'brute') {
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.moveTo(this.size * 0.5, 0);
                    ctx.lineTo(-this.size * 0.3, -this.size * 0.5);
                    ctx.moveTo(this.size * 0.5, 0);
                    ctx.lineTo(-this.size * 0.3, this.size * 0.5);
                    ctx.moveTo(-this.size * 0.3, -this.size * 0.5);
                    ctx.lineTo(-this.size * 0.3, this.size * 0.5);
                    ctx.stroke();
                }
                break;
                
            case 'square':
                // 方形
                ctx.strokeRect(-this.size/2, -this.size/2, this.size, this.size);
                
                // 坦克型和炮手型内部装饰
                if (this.typeName === 'tank') {
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.moveTo(-this.size/2, 0);
                    ctx.lineTo(this.size/2, 0);
                    ctx.moveTo(0, -this.size/2);
                    ctx.lineTo(0, this.size/2);
                    ctx.stroke();
                    
                    // 四角装饰
                    ctx.beginPath();
                    ctx.moveTo(-this.size/3, -this.size/3);
                    ctx.lineTo(-this.size/3, this.size/3);
                    ctx.lineTo(this.size/3, this.size/3);
                    ctx.lineTo(this.size/3, -this.size/3);
                    ctx.closePath();
                    ctx.stroke();
                } else if (this.typeName === 'artillery') {
                    ctx.lineWidth = 1.5;
                    // 炮管
                    ctx.beginPath();
                    ctx.moveTo(0, 0);
                    ctx.lineTo(this.size * 0.7, 0);
                    ctx.stroke();
                    
                    // 炮口
                    ctx.beginPath();
                    ctx.arc(this.size * 0.7, 0, this.size * 0.15, 0, Math.PI * 2);
                    ctx.stroke();
                }
                break;
                
            case 'diamond':
                // 菱形
                ctx.beginPath();
                ctx.moveTo(this.size, 0);
                ctx.lineTo(0, -this.size);
                ctx.lineTo(-this.size, 0);
                ctx.lineTo(0, this.size);
                ctx.closePath();
                ctx.stroke();
                
                // 射击型特殊标记
                if (this.canShoot) {
                    ctx.lineWidth = 1.5;
                    
                    if (this.typeName === 'shooter') {
                        // 射手型：内部圆形
                        ctx.beginPath();
                        ctx.arc(0, 0, this.size * 0.5, 0, Math.PI * 2);
                        ctx.stroke();
                    } else if (this.typeName === 'sniper') {
                        // 狙击型：十字准星
                        ctx.beginPath();
                        ctx.moveTo(-this.size * 0.4, 0);
                        ctx.lineTo(this.size * 0.4, 0);
                        ctx.moveTo(0, -this.size * 0.4);
                        ctx.lineTo(0, this.size * 0.4);
                        ctx.stroke();
                        
                        ctx.beginPath();
                        ctx.arc(0, 0, this.size * 0.3, 0, Math.PI * 2);
                        ctx.stroke();
                    }
                }
                break;
        }
        
        ctx.restore();
    }
}

// 投射物类
class Projectile {
    constructor(x, y, targetX, targetY) {
        this.x = x;
        this.y = y;
        this.size = 6;
        this.speed = 8;
        this.damage = 1;
        this.color = '#ffff00';
        
        const dx = targetX - x;
        const dy = targetY - y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        this.vx = (dx / dist) * this.speed;
        this.vy = (dy / dist) * this.speed;
    }

    update() {
        this.x += this.vx;
        this.y += this.vy;
    }

    draw() {
        const screenPos = worldToScreen(this.x, this.y);
        
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(screenPos.x, screenPos.y, this.size, 0, Math.PI * 2);
        ctx.fill();
    }

    isOffScreen() {
        return this.x < 0 || this.x > config.worldWidth || this.y < 0 || this.y > config.worldHeight;
    }
}

// 精英冲刺敌人类
class EliteDasher extends Enemy {
    constructor(x, y, speed = 1) {
        super(x, y, speed, 'eliteDasher');
        
        // 冲刺相关
        this.state = 'chase'; // chase, preparing, flashing, dashing, stunned
        this.prepareTime = 0;
        this.prepareMaxTime = 60; // 1秒停顿
        this.flashTime = 0;
        this.flashMaxTime = 60; // 1秒闪光时间（短暂提示）
        this.dashSpeed = 20; // 从15增加到20，加快冲刺速度
        this.dashDirection = { x: 0, y: 0 };
        this.dashDistance = 0;
        this.dashMaxDistance = 1200 + Math.random() * 600; // 1200-1800随机距离（大幅增加）
        this.dashCooldown = 0;
        this.dashCooldownMax = 300; // 5秒冷却
        
        // 距离控制
        this.minDistance = 200; // 最小距离，过近会后退
        this.maxDistance = 500; // 最大距离，过远会接近
        this.optimalDistance = 350; // 最佳攻击距离
        
        // 攻击延迟机制
        this.attackDelayOnHit = 60; // 被攻击时延迟1秒
        
        // 视觉效果
        this.trailPositions = [];
        this.flashIntensity = 0;
        this.flashFrame = 0; // 闪光帧计数
        this.canBeParried = false; // 是否可以被振刀
        
        // 无敌状态（不受普通攻击伤害）
        this.invulnerable = true;
    }

    update(player) {
        const dx = player.x - this.x;
        const dy = player.y - this.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        
        switch(this.state) {
            case 'chase':
                // 距离控制：过近后退，过远接近，保持最佳距离
                if (dist < this.minDistance) {
                    // 过近，主动后退
                    this.x -= (dx / dist) * this.speed * 1.5; // 后退速度稍快
                    this.y -= (dy / dist) * this.speed * 1.5;
                    console.log('[精英] 距离过近，后退拉开距离');
                } else if (dist > this.maxDistance) {
                    // 过远，接近玩家
                    this.x += (dx / dist) * this.speed;
                    this.y += (dy / dist) * this.speed;
                } else if (dist > this.optimalDistance) {
                    // 在合理范围内，缓慢接近到最佳距离
                    this.x += (dx / dist) * this.speed * 0.5;
                    this.y += (dy / dist) * this.speed * 0.5;
                }
                
                // 冷却结束且距离合适时开始准备
                if (this.dashCooldown <= 0 && dist < this.maxDistance && dist > this.minDistance) {
                    this.state = 'preparing';
                    this.prepareTime = 0;
                    console.log('[精英] 开始准备攻击');
                }
                
                this.dashCooldown = Math.max(0, this.dashCooldown - 1);
                break;
                
            case 'preparing':
                // 准备阶段，停止移动，停顿1秒
                this.prepareTime++;
                
                // 准备完成，进入闪光阶段
                if (this.prepareTime >= this.prepareMaxTime) {
                    this.state = 'flashing';
                    this.flashTime = 0;
                    this.flashIntensity = 1;
                    this.flashFrame = 0;
                    
                    // 播放闪光音效
                    if (typeof playEliteFlashSound === 'function') {
                        playEliteFlashSound();
                    }
                    console.log('[精英] 闪光！准备冲刺');
                }
                break;
                
            case 'flashing':
                // 闪光阶段，持续1秒，给玩家反应时间
                this.flashTime++;
                
                // 闪光结束，开始冲刺
                if (this.flashTime >= this.flashMaxTime) {
                    this.state = 'dashing';
                    this.dashDistance = 0;
                    this.canBeParried = true; // 冲刺期间可以振刀
                    
                    // 计算冲刺方向
                    const targetDx = player.x - this.x;
                    const targetDy = player.y - this.y;
                    const targetDist = Math.sqrt(targetDx * targetDx + targetDy * targetDy);
                    this.dashDirection = {
                        x: targetDx / targetDist,
                        y: targetDy / targetDist
                    };
                    
                    // 变为蓝色
                    this.color = '#00aaff';
                    
                    // 播放冲刺音效
                    if (typeof playEliteDashSound === 'function') {
                        playEliteDashSound();
                    }
                    console.log('[精英] 开始冲刺！振刀窗口开启');
                }
                break;
                
            case 'dashing':
                // 高速冲刺，整个冲刺期间都可以振刀
                this.x += this.dashDirection.x * this.dashSpeed;
                this.y += this.dashDirection.y * this.dashSpeed;
                this.dashDistance += this.dashSpeed;
                
                // 记录拖尾位置
                this.trailPositions.push({ x: this.x, y: this.y });
                if (this.trailPositions.length > 15) {
                    this.trailPositions.shift();
                }
                
                // 冲刺结束，振刀窗口期结束
                if (this.dashDistance >= this.dashMaxDistance) {
                    this.state = 'chase';
                    this.dashCooldown = this.dashCooldownMax;
                    this.color = '#888888'; // 恢复灰色
                    this.trailPositions = [];
                    this.canBeParried = false; // 振刀窗口期结束
                    console.log('[精英] 冲刺结束，进入冷却，振刀窗口期结束');
                }
                break;
                
            case 'stunned':
                // 被打断，短暂眩晕
                this.dashCooldown--;
                if (this.dashCooldown <= 0) {
                    this.state = 'chase';
                    this.color = '#888888';
                    this.trailPositions = [];
                    console.log('[精英] 眩晕结束');
                }
                break;
        }
        
        // 闪光效果衰减
        if (this.flashIntensity > 0) {
            this.flashIntensity *= 0.92; // 快速衰减
            this.flashFrame++;
        }
    }

    // 被振刀反击
    parry() {
        if (!this.canBeParried) return false;
        
        // 成功振刀
        this.health = 0; // 直接击杀
        return true;
    }

    // 被攻击打断
    interrupt() {
        if (this.state === 'preparing' || this.state === 'flashing') {
            this.state = 'stunned';
            this.dashCooldown = 60; // 1秒眩晕
            this.canBeParried = false;
            this.flashIntensity = 0;
            this.color = '#888888';
            
            // 打断特效
            for (let i = 0; i < 10; i++) {
                gameState.particles.push(new Particle(
                    this.x,
                    this.y,
                    '#ffff00',
                    Math.random() * Math.PI * 2,
                    2 + Math.random() * 4
                ));
            }
            
            console.log('[精英] 被打断！');
            return true;
        }
        return false;
    }
    
    // 被攻击时延迟冲刺（不造成伤害，但延后攻击）
    onHit() {
        // 只在追逐状态下延迟冲刺
        if (this.state === 'chase' && this.dashCooldown < this.dashCooldownMax) {
            this.dashCooldown = Math.min(this.dashCooldown + this.attackDelayOnHit, this.dashCooldownMax);
            console.log(`[精英] 被攻击，冲刺延迟 +1秒，当前冷却: ${this.dashCooldown}`);
            return true;
        }
        return false;
    }

    draw() {
        // 绘制拖尾
        if (this.state === 'dashing' && this.trailPositions.length > 0) {
            for (let i = 0; i < this.trailPositions.length; i++) {
                const pos = this.trailPositions[i];
                const screenPos = worldToScreen(pos.x, pos.y);
                const alpha = (i / this.trailPositions.length) * 0.6;
                const angle = Math.atan2(this.dashDirection.y, this.dashDirection.x);
                
                ctx.save();
                ctx.translate(screenPos.x, screenPos.y);
                ctx.rotate(angle);
                ctx.globalAlpha = alpha;
                
                ctx.strokeStyle = '#00aaff';
                ctx.lineWidth = 2;
                ctx.shadowBlur = 20;
                ctx.shadowColor = '#00aaff';
                
                ctx.beginPath();
                ctx.moveTo(this.size * 0.8, 0);
                ctx.lineTo(-this.size * 0.5, -this.size * 0.6);
                ctx.lineTo(-this.size * 0.2, 0);
                ctx.lineTo(-this.size * 0.5, this.size * 0.6);
                ctx.closePath();
                ctx.stroke();
                
                ctx.restore();
            }
        }
        
        // 绘制主体
        const screenPos = worldToScreen(this.x, this.y);
        const angle = this.state === 'dashing' 
            ? Math.atan2(this.dashDirection.y, this.dashDirection.x)
            : Math.atan2(gameState.player.y - this.y, gameState.player.x - this.x);
        
        ctx.save();
        ctx.translate(screenPos.x, screenPos.y);
        ctx.rotate(angle);
        
        // 增强圆形闪光（闪光阶段）
        if (this.state === 'flashing' && this.flashIntensity > 0) {
            // 最外圈 - 巨大的扩散光晕
            ctx.fillStyle = `rgba(0, 255, 255, ${this.flashIntensity * 0.4})`;
            ctx.shadowBlur = 200 * this.flashIntensity;
            ctx.shadowColor = '#00ffff';
            ctx.beginPath();
            ctx.arc(0, 0, this.size * 10, 0, Math.PI * 2);
            ctx.fill();
            
            // 外圈 - 强烈闪光
            ctx.fillStyle = `rgba(0, 255, 255, ${this.flashIntensity * 0.7})`;
            ctx.shadowBlur = 150 * this.flashIntensity;
            ctx.shadowColor = '#00ffff';
            ctx.beginPath();
            ctx.arc(0, 0, this.size * 6, 0, Math.PI * 2);
            ctx.fill();
            
            // 中圈 - 更强烈的光
            ctx.fillStyle = `rgba(255, 255, 255, ${this.flashIntensity * 0.8})`;
            ctx.shadowBlur = 100 * this.flashIntensity;
            ctx.shadowColor = '#ffffff';
            ctx.beginPath();
            ctx.arc(0, 0, this.size * 4, 0, Math.PI * 2);
            ctx.fill();
            
            // 内圈 - 核心强光
            ctx.fillStyle = `rgba(255, 255, 255, ${this.flashIntensity * 0.95})`;
            ctx.shadowBlur = 80 * this.flashIntensity;
            ctx.shadowColor = '#ffffff';
            ctx.beginPath();
            ctx.arc(0, 0, this.size * 2, 0, Math.PI * 2);
            ctx.fill();
        }
        
        // 主体箭头（闪光时增强亮度）
        if (this.state === 'flashing' && this.flashIntensity > 0) {
            // 闪光时使用白色高亮
            ctx.strokeStyle = `rgba(255, 255, 255, ${0.7 + this.flashIntensity * 0.3})`;
            ctx.lineWidth = 4;
            ctx.shadowBlur = 60 * this.flashIntensity;
            ctx.shadowColor = '#00ffff';
            
            // 绘制发光的箭头
            ctx.beginPath();
            ctx.moveTo(this.size * 0.8, 0);
            ctx.lineTo(-this.size * 0.5, -this.size * 0.6);
            ctx.lineTo(-this.size * 0.2, 0);
            ctx.lineTo(-this.size * 0.5, this.size * 0.6);
            ctx.closePath();
            ctx.stroke();
            
            // 填充发光效果
            ctx.fillStyle = `rgba(0, 255, 255, ${this.flashIntensity * 0.5})`;
            ctx.fill();
        } else {
            // 正常状态
            ctx.strokeStyle = this.color;
            ctx.lineWidth = 3;
            ctx.shadowBlur = this.state === 'dashing' ? 30 : 15;
            ctx.shadowColor = this.color;
            
            ctx.beginPath();
            ctx.moveTo(this.size * 0.8, 0);
            ctx.lineTo(-this.size * 0.5, -this.size * 0.6);
            ctx.lineTo(-this.size * 0.2, 0);
            ctx.lineTo(-this.size * 0.5, this.size * 0.6);
            ctx.closePath();
            ctx.stroke();
        }
        
        // 精英标记
        if (this.state !== 'dashing') {
            ctx.strokeStyle = '#ffff00';
            ctx.lineWidth = 1.5;
            ctx.shadowBlur = 10;
            ctx.shadowColor = '#ffff00';
            ctx.beginPath();
            ctx.arc(0, 0, this.size * 0.4, 0, Math.PI * 2);
            ctx.stroke();
        }
        
        ctx.restore();
    }
}

// 敌人子弹类
class EnemyProjectile {
    constructor(x, y, angle, color) {
        this.x = x;
        this.y = y;
        this.angle = angle;
        this.speed = 4;
        this.size = 6;
        this.color = color;
        this.damage = 1;
        this.vx = Math.cos(angle) * this.speed;
        this.vy = Math.sin(angle) * this.speed;
    }

    update() {
        this.x += this.vx;
        this.y += this.vy;
    }

    draw() {
        const screenPos = worldToScreen(this.x, this.y);
        
        ctx.save();
        
        // 发光效果
        ctx.shadowBlur = 15;
        ctx.shadowColor = this.color;
        ctx.fillStyle = this.color;
        
        // 菱形子弹
        ctx.translate(screenPos.x, screenPos.y);
        ctx.rotate(this.angle);
        ctx.beginPath();
        ctx.moveTo(this.size, 0);
        ctx.lineTo(0, -this.size * 0.5);
        ctx.lineTo(-this.size, 0);
        ctx.lineTo(0, this.size * 0.5);
        ctx.closePath();
        ctx.fill();
        
        ctx.restore();
    }

    isOffScreen() {
        return this.x < 0 || this.x > config.worldWidth || 
               this.y < 0 || this.y > config.worldHeight;
    }
}

// 商店光球类
class ShopOrb {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.size = 30;
        this.color = '#ffaa00';
        this.glowIntensity = 40;
        this.pulsePhase = 0;
        this.interactRange = 80;
    }

    update() {
        this.pulsePhase += 0.05;
    }

    canInteract(player) {
        const dist = Math.hypot(player.x - this.x, player.y - this.y);
        return dist < this.interactRange;
    }

    draw() {
        const screenPos = worldToScreen(this.x, this.y);
        const pulse = Math.sin(this.pulsePhase) * 0.3 + 1;
        
        ctx.save();
        
        // 外层光环
        for (let i = 0; i < 3; i++) {
            const radius = (this.size + i * 15) * pulse;
            const alpha = (0.4 - i * 0.1) * pulse;
            
            const gradient = ctx.createRadialGradient(
                screenPos.x, screenPos.y, 0,
                screenPos.x, screenPos.y, radius
            );
            gradient.addColorStop(0, `rgba(255, 170, 0, ${alpha})`);
            gradient.addColorStop(1, 'rgba(255, 170, 0, 0)');
            
            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.arc(screenPos.x, screenPos.y, radius, 0, Math.PI * 2);
            ctx.fill();
        }
        
        // 核心光球
        ctx.shadowBlur = this.glowIntensity * pulse;
        ctx.shadowColor = this.color;
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(screenPos.x, screenPos.y, this.size * pulse, 0, Math.PI * 2);
        ctx.fill();
        
        // 内部亮点
        ctx.shadowBlur = 20;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(screenPos.x - 5, screenPos.y - 5, this.size * 0.3, 0, Math.PI * 2);
        ctx.fill();
        
        // 交互提示
        if (this.canInteract(gameState.player)) {
            ctx.shadowBlur = 10;
            ctx.font = 'bold 20px Courier New';
            ctx.fillStyle = '#ffaa00';
            ctx.textAlign = 'center';
            ctx.fillText('按 E 打开商店', screenPos.x, screenPos.y - this.size - 30);
        }
        
        ctx.restore();
    }
}

// 粒子效果类
class Particle {
    constructor(x, y, color, angle = null, speed = null) {
        this.x = x;
        this.y = y;
        this.size = Math.random() * 4 + 2;
        
        if (angle !== null && speed !== null) {
            // 指定方向和速度
            this.speedX = Math.cos(angle) * speed;
            this.speedY = Math.sin(angle) * speed;
        } else {
            // 随机方向
            this.speedX = (Math.random() - 0.5) * 6;
            this.speedY = (Math.random() - 0.5) * 6;
        }
        
        this.color = color;
        this.life = 40;
        this.maxLife = 40;
        this.rotation = Math.random() * Math.PI * 2;
        this.rotationSpeed = (Math.random() - 0.5) * 0.3;
    }

    update() {
        this.x += this.speedX || this.vx || 0;
        this.y += this.speedY || this.vy || 0;
        
        if (this.speedX !== undefined) {
            this.speedX *= 0.95; // 阻力
            this.speedY *= 0.95;
        }
        if (this.vx !== undefined) {
            this.vx *= 0.95;
            this.vy *= 0.95;
        }
        
        this.rotation += this.rotationSpeed || 0;
        this.life--;
    }

    draw() {
        const screenPos = worldToScreen(this.x, this.y);
        const alpha = this.life / this.maxLife;
        
        ctx.save();
        ctx.translate(screenPos.x, screenPos.y);
        ctx.rotate(this.rotation);
        ctx.globalAlpha = alpha;
        
        // 发光效果
        const glowIntensity = this.glowIntensity || 10;
        ctx.shadowBlur = glowIntensity * alpha;
        ctx.shadowColor = this.color;
        
        // 碎片类型特殊绘制
        if (this.type === 'shard' && this.shape) {
            ctx.strokeStyle = this.color;
            ctx.lineWidth = 2;
            
            // 根据形状绘制碎片
            switch(this.shape) {
                case 'arrow':
                    ctx.beginPath();
                    ctx.moveTo(this.size * 0.8, 0);
                    ctx.lineTo(-this.size * 0.5, -this.size * 0.6);
                    ctx.lineTo(-this.size * 0.2, 0);
                    ctx.lineTo(-this.size * 0.5, this.size * 0.6);
                    ctx.closePath();
                    ctx.stroke();
                    break;
                case 'triangle':
                    ctx.beginPath();
                    ctx.moveTo(this.size, 0);
                    ctx.lineTo(-this.size * 0.5, -this.size * 0.866);
                    ctx.lineTo(-this.size * 0.5, this.size * 0.866);
                    ctx.closePath();
                    ctx.stroke();
                    break;
                case 'square':
                    ctx.strokeRect(-this.size/2, -this.size/2, this.size, this.size);
                    break;
                case 'diamond':
                    ctx.beginPath();
                    ctx.moveTo(this.size, 0);
                    ctx.lineTo(0, -this.size);
                    ctx.lineTo(-this.size, 0);
                    ctx.lineTo(0, this.size);
                    ctx.closePath();
                    ctx.stroke();
                    break;
            }
        } else {
            // 普通粒子
            ctx.fillStyle = this.color;
            const halfSize = this.size / 2;
            ctx.fillRect(-halfSize, -halfSize, this.size, this.size);
        }
        
        ctx.restore();
    }
}

// 经验球类
class ExpOrb {
    constructor(x, y, value = 10) {
        this.x = x;
        this.y = y;
        this.value = value;
        this.size = 8;
        this.color = '#00ff88';
        this.glowIntensity = 15;
        this.pulsePhase = Math.random() * Math.PI * 2;
        this.magnetRange = 150; // 吸引范围
        this.magnetSpeed = 3;
    }

    update(player) {
        // 检测玩家距离
        const dx = player.x - this.x;
        const dy = player.y - this.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        
        // 磁力吸引
        if (dist < this.magnetRange) {
            const pullStrength = 1 - (dist / this.magnetRange);
            this.x += (dx / dist) * this.magnetSpeed * pullStrength;
            this.y += (dy / dist) * this.magnetSpeed * pullStrength;
        }
        
        // 检测拾取
        if (dist < player.size + this.size) {
            return true; // 被拾取
        }
        
        return false;
    }

    draw() {
        const screenPos = worldToScreen(this.x, this.y);
        const pulse = Math.sin(Date.now() * 0.005 + this.pulsePhase) * 0.3 + 1;
        
        ctx.save();
        
        // 外层光晕
        const gradient = ctx.createRadialGradient(
            screenPos.x, screenPos.y, 0,
            screenPos.x, screenPos.y, this.size * 2 * pulse
        );
        gradient.addColorStop(0, 'rgba(0, 255, 136, 0.8)');
        gradient.addColorStop(0.5, 'rgba(0, 255, 136, 0.4)');
        gradient.addColorStop(1, 'rgba(0, 255, 136, 0)');
        
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(screenPos.x, screenPos.y, this.size * 2 * pulse, 0, Math.PI * 2);
        ctx.fill();
        
        // 核心
        ctx.fillStyle = this.color;
        ctx.shadowBlur = this.glowIntensity * pulse;
        ctx.shadowColor = this.color;
        ctx.beginPath();
        ctx.arc(screenPos.x, screenPos.y, this.size, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.restore();
    }
}

// 商店物品定义
const shopItemTemplates = {
    meleeRange: {
        name: '攻击范围提升',
        description: '近战攻击范围 +20',
        basePrice: 50,
        rarity: 'common',
        effect: () => {
            gameState.playerUpgrades.meleeRangeBonus += 20;
        }
    },
    criticalReduction: {
        name: '暴击触发降低',
        description: '暴击所需击杀 -1',
        basePrice: 100,
        rarity: 'rare',
        effect: () => {
            gameState.playerUpgrades.criticalThreshold = Math.max(2, gameState.playerUpgrades.criticalThreshold - 1);
        }
    },
    moveSpeed: {
        name: '移动速度提升',
        description: '移动速度 +20%',
        basePrice: 60,
        rarity: 'common',
        effect: () => {
            gameState.playerUpgrades.moveSpeedBonus += 0.3;
        }
    },
    chargeSpeed: {
        name: '蓄力速度提升',
        description: '激光蓄力速度 +25%',
        basePrice: 80,
        rarity: 'uncommon',
        effect: () => {
            gameState.playerUpgrades.chargeSpeedBonus += 0.25;
        }
    },
    shield: {
        name: '能量护盾',
        description: '抵挡一次致命伤害',
        basePrice: 150,
        rarity: 'epic',
        effect: () => {
            gameState.playerUpgrades.hasShield = true;
            gameState.playerUpgrades.shieldActive = true;
        }
    },
    extraLife: {
        name: '额外生命',
        description: '获得1条额外生命',
        basePrice: 200,
        rarity: 'legendary',
        effect: () => {
            gameState.lives = Math.min(gameState.maxLives, gameState.lives + 1);
        }
    },
    healthRestore: {
        name: '生命恢复',
        description: '恢复全部生命值',
        basePrice: 40,
        rarity: 'common',
        effect: () => {
            gameState.player.health = gameState.player.maxHealth;
        }
    },
    meleeDamage: {
        name: '攻击力提升',
        description: '近战伤害 +2',
        basePrice: 70,
        rarity: 'uncommon',
        effect: () => {
            gameState.player.meleeDamage += 2;
        }
    },
    // 新增：正负面结合物品
    giantForm: {
        name: '巨人形态',
        description: '体型 +20%，血量 +30',
        basePrice: 80,
        rarity: 'uncommon',
        effect: () => {
            gameState.player.size *= 1.2;
            gameState.player.maxHealth += 30;
            gameState.player.health += 30;
        }
    },
    glassCannonMode: {
        name: '玻璃大炮',
        description: '伤害 +50%，血量上限 -30%',
        basePrice: 90,
        rarity: 'rare',
        effect: () => {
            gameState.player.meleeDamage *= 1.5;
            gameState.player.maxHealth *= 0.7;
            gameState.player.health = Math.min(gameState.player.health, gameState.player.maxHealth);
        }
    },
    berserkerRage: {
        name: '狂暴之怒',
        description: '血量低于30%时伤害 +100%',
        basePrice: 100,
        rarity: 'rare',
        effect: () => {
            gameState.playerUpgrades.berserkerMode = true;
        }
    },
    riskReward: {
        name: '风险投资',
        description: '体型 -15%，移速 +30%，伤害 +20%',
        basePrice: 120,
        rarity: 'epic',
        effect: () => {
            gameState.player.size *= 0.85;
            gameState.playerUpgrades.moveSpeedBonus += 0.3;
            gameState.player.meleeDamage *= 1.2;
        }
    },
    vampiricTouch: {
        name: '吸血之触',
        description: '击杀回复5血量，血量上限 -20',
        basePrice: 110,
        rarity: 'rare',
        effect: () => {
            gameState.playerUpgrades.vampiric = true;
            gameState.player.maxHealth -= 20;
            gameState.player.health = Math.min(gameState.player.health, gameState.player.maxHealth);
        }
    },
    // 新增：延迟生效物品
    delayedPower: {
        name: '延迟强化',
        description: '3波后：伤害 +50%',
        basePrice: 60,
        rarity: 'uncommon',
        effect: () => {
            gameState.delayedEffects.push({
                name: '延迟强化',
                triggerWave: gameState.wave + 3,
                effect: () => {
                    gameState.player.meleeDamage *= 1.5;
                    console.log('[延迟效果] 延迟强化生效！伤害 +50%');
                },
                description: '伤害 +50%'
            });
        }
    },
    sacrificialPact: {
        name: '献祭契约',
        description: '接下来3波受伤 +30%，之后伤害 +50%',
        basePrice: 70,
        rarity: 'rare',
        effect: () => {
            // 负面效果：3波内受伤增加
            gameState.delayedEffects.push({
                name: '献祭契约（负面）',
                triggerWave: gameState.wave + 3,
                isNegative: true,
                damageMultiplier: 1.3,
                effect: () => {
                    // 移除负面效果
                    gameState.delayedEffects = gameState.delayedEffects.filter(e => e.name !== '献祭契约（负面）');
                    console.log('[延迟效果] 献祭契约负面效果结束');
                },
                description: '受伤 +30%'
            });
            // 正面效果：3波后伤害增加
            gameState.delayedEffects.push({
                name: '献祭契约（正面）',
                triggerWave: gameState.wave + 3,
                effect: () => {
                    gameState.player.meleeDamage *= 1.5;
                    console.log('[延迟效果] 献祭契约正面效果生效！伤害 +50%');
                },
                description: '伤害 +50%'
            });
        }
    },
    growingStrength: {
        name: '成长之力',
        description: '每波伤害 +5%（最多5波）',
        basePrice: 90,
        rarity: 'rare',
        effect: () => {
            for (let i = 1; i <= 5; i++) {
                gameState.delayedEffects.push({
                    name: `成长之力 ${i}`,
                    triggerWave: gameState.wave + i,
                    effect: () => {
                        gameState.player.meleeDamage *= 1.05;
                        console.log(`[延迟效果] 成长之力 ${i}/5 生效！伤害 +5%`);
                    },
                    description: `伤害 +5% (${i}/5)`
                });
            }
        }
    },
    timeWarp: {
        name: '时间扭曲',
        description: '2波后：攻击速度 +40%',
        basePrice: 100,
        rarity: 'epic',
        effect: () => {
            gameState.delayedEffects.push({
                name: '时间扭曲',
                triggerWave: gameState.wave + 2,
                effect: () => {
                    gameState.player.meleeMaxCooldown *= 0.6;
                    console.log('[延迟效果] 时间扭曲生效！攻击速度 +40%');
                },
                description: '攻击速度 +40%'
            });
        }
    },
    evolutionSerum: {
        name: '进化血清',
        description: '每2波：随机属性 +10%',
        basePrice: 130,
        rarity: 'epic',
        effect: () => {
            for (let i = 1; i <= 3; i++) {
                gameState.delayedEffects.push({
                    name: `进化血清 ${i}`,
                    triggerWave: gameState.wave + i * 2,
                    effect: () => {
                        const rand = Math.random();
                        if (rand < 0.33) {
                            gameState.player.meleeDamage *= 1.1;
                            console.log(`[延迟效果] 进化血清 ${i}/3：伤害 +10%`);
                        } else if (rand < 0.66) {
                            gameState.playerUpgrades.moveSpeedBonus += 0.1;
                            console.log(`[延迟效果] 进化血清 ${i}/3：移速 +10%`);
                        } else {
                            gameState.player.maxHealth *= 1.1;
                            gameState.player.health *= 1.1;
                            console.log(`[延迟效果] 进化血清 ${i}/3：血量 +10%`);
                        }
                    },
                    description: `随机属性 +10% (${i}/3)`
                });
            }
        }
    },
    unstableCore: {
        name: '不稳定核心',
        description: '体型 -20%，3波后：暴击范围 +100%',
        basePrice: 140,
        rarity: 'legendary',
        effect: () => {
            gameState.player.size *= 0.8;
            gameState.delayedEffects.push({
                name: '不稳定核心',
                triggerWave: gameState.wave + 3,
                effect: () => {
                    gameState.playerUpgrades.criticalRangeBonus = 2.0;
                    console.log('[延迟效果] 不稳定核心爆发！暴击范围 +100%');
                },
                description: '暴击范围 +100%'
            });
        }
    },
    // 新增：攻击卫星
    attackSatellite: {
        name: '攻击卫星',
        description: '环绕卫星，造成50%伤害（最多5个）',
        basePrice: 120,
        rarity: 'epic',
        effect: () => {
            if (gameState.playerUpgrades.satellites.length < 5) {
                const index = gameState.playerUpgrades.satellites.length;
                const total = index + 1;
                const satellite = new Satellite(index, total);
                gameState.playerUpgrades.satellites.push(satellite);
                
                // 重新分配所有卫星的角度
                gameState.playerUpgrades.satellites.forEach((sat, i) => {
                    sat.index = i;
                    sat.total = gameState.playerUpgrades.satellites.length;
                    sat.angle = (Math.PI * 2 * i) / gameState.playerUpgrades.satellites.length;
                });
                
                console.log(`[商店] 购买攻击卫星，当前数量: ${gameState.playerUpgrades.satellites.length}/5`);
            } else {
                console.log('[商店] 卫星数量已达上限（5个）');
            }
        }
    }
};

// 键盘输入
const keys = {};
window.addEventListener('keydown', (e) => {
    // ESC键暂停/继续游戏
    if (e.key === 'Escape') {
        e.preventDefault();
        if (!keys['Escape']) {
            // 如果商店打开，关闭商店
            if (gameState.shopOpen) {
                closeShop();
            } else {
                gameState.paused = !gameState.paused;
                console.log(gameState.paused ? '游戏已暂停' : '游戏继续');
            }
        }
    }
    
    // E键打开商店
    if (e.key === 'e' || e.key === 'E') {
        if (gameState.waveResting && gameState.shopOrb && !gameState.shopOpen) {
            if (gameState.shopOrb.canInteract(gameState.player)) {
                openShop();
            }
        }
    }
    
    // R键开始下一波
    if (e.key === 'r' || e.key === 'R') {
        if (gameState.waveResting && !gameState.shopOpen) {
            startNextWave();
        }
    }
    
    // F键刷新商店
    if (e.key === 'f' || e.key === 'F') {
        if (gameState.shopOpen) {
            refreshShop();
        }
    }
    
    // 数字键1-5购买商品
    if (gameState.shopOpen && e.key >= '1' && e.key <= '5') {
        const index = parseInt(e.key) - 1;
        buyShopItem(index);
    }
    
    // 空格键振刀（parry）
    if (e.key === ' ' || e.key === 'Spacebar') {
        e.preventDefault();
        if (!keys[' '] && gameState.canControl && !gameState.isReviving) {
            performParry();
        }
    }
    
    // K键切换自动振刀（仅训练模式）
    if (e.key === 'k' || e.key === 'K') {
        if (gameState.trainingMode && !keys['k']) {
            gameState.autoParry = !gameState.autoParry;
            console.log(`[训练] 自动振刀: ${gameState.autoParry ? '开启' : '关闭'}`);
            
            // 显示提示
            const message = gameState.autoParry ? '自动振刀已开启' : '自动振刀已关闭';
            // 可以在这里添加UI提示
        }
    }
    
    keys[e.key] = true;
});
window.addEventListener('keyup', (e) => keys[e.key] = false);

// 鼠标输入
const mouse = {
    x: 0,
    y: 0,
    leftDown: false,
    rightDown: false
};

canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = e.clientX - rect.left;
    mouse.y = e.clientY - rect.top;
    
    // 更新鼠标世界坐标
    gameState.mouseWorldX = mouse.x + camera.x;
    gameState.mouseWorldY = mouse.y + camera.y;
    
    // 检测暂停菜单按钮悬停
    if (gameState.paused && !gameState.shopOpen) {
        Object.values(pauseMenuButtons).forEach(btn => {
            btn.hovered = mouse.x >= btn.x && mouse.x <= btn.x + btn.width &&
                         mouse.y >= btn.y && mouse.y <= btn.y + btn.height;
        });
    }
});

canvas.addEventListener('mousedown', (e) => {
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const screenX = e.clientX - rect.left;
    const screenY = e.clientY - rect.top;
    
    // 检测暂停菜单按钮点击
    if (gameState.paused && !gameState.shopOpen) {
        if (pauseMenuButtons.resume.hovered) {
            gameState.paused = false;
            return;
        }
        if (pauseMenuButtons.restart.hovered) {
            restartGame();
            return;
        }
        if (pauseMenuButtons.mainMenu.hovered) {
            returnToMainMenu();
            return;
        }
    }
    
    if (e.button === 0) { // 左键 - 近战攻击
        mouse.leftDown = true;
        performMeleeAttack();
    } else if (e.button === 2) { // 右键 - 开始蓄力
        mouse.rightDown = true;
        startCharging();
    }
});

canvas.addEventListener('mouseup', (e) => {
    e.preventDefault();
    
    if (e.button === 0) {
        mouse.leftDown = false;
    } else if (e.button === 2) {
        mouse.rightDown = false;
        releaseLaser();
    }
});

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

// 初始化游戏
function init() {
    gameState.player = new Player(config.worldWidth / 2, config.worldHeight / 2);
    initBackgroundParticles(); // 初始化背景粒子
}

// 更新摄像机位置
function updateCamera() {
    camera.x = gameState.player.x - config.width / 2;
    camera.y = gameState.player.y - config.height / 2;
    
    // 限制摄像机在世界边界内
    camera.x = Math.max(0, Math.min(config.worldWidth - config.width, camera.x));
    camera.y = Math.max(0, Math.min(config.worldHeight - config.height, camera.y));
    
    // 死亡晃动（强烈）
    if (gameState.deathShake > 0) {
        const intensity = gameState.deathShake / 30;
        gameState.cameraShake.x = (Math.random() - 0.5) * 15 * intensity;
        gameState.cameraShake.y = (Math.random() - 0.5) * 15 * intensity;
        gameState.deathShake--;
    }
    // 击杀抖动（中等强度）
    else if (gameState.killShake > 0) {
        const intensity = gameState.killShake / 15;
        gameState.cameraShake.x = (Math.random() - 0.5) * 8 * intensity;
        gameState.cameraShake.y = (Math.random() - 0.5) * 8 * intensity;
        gameState.killShake--;
    }
    // 音乐节奏抖动（小幅度）
    else if (typeof getBassIntensity === 'function') {
        const bassIntensity = getBassIntensity();
        if (bassIntensity > 0.5) {
            const shakeAmount = (bassIntensity - 0.5) * 3;
            gameState.cameraShake.x = (Math.random() - 0.5) * shakeAmount;
            gameState.cameraShake.y = (Math.random() - 0.5) * shakeAmount;
        } else {
            gameState.cameraShake.x *= 0.85;
            gameState.cameraShake.y *= 0.85;
        }
    }
    
    // 应用抖动
    camera.x += gameState.cameraShake.x;
    camera.y += gameState.cameraShake.y;
}

// 世界坐标转屏幕坐标
function worldToScreen(x, y) {
    return {
        x: x - camera.x,
        y: y - camera.y
    };
}

// 屏幕坐标转世界坐标
function screenToWorld(x, y) {
    return {
        x: x + camera.x,
        y: y + camera.y
    };
}

// 生成敌人（基于波次调整难度）
function spawnEnemy() {
    const side = Math.floor(Math.random() * 4);
    let x, y;
    
    // 在摄像机视野外生成
    const spawnDistance = 100;
    switch(side) {
        case 0:
            x = camera.x + Math.random() * config.width;
            y = camera.y - spawnDistance;
            break;
        case 1:
            x = camera.x + config.width + spawnDistance;
            y = camera.y + Math.random() * config.height;
            break;
        case 2:
            x = camera.x + Math.random() * config.width;
            y = camera.y + config.height + spawnDistance;
            break;
        case 3:
            x = camera.x - spawnDistance;
            y = camera.y + Math.random() * config.height;
            break;
    }
    
    // 确保在世界边界内
    x = Math.max(0, Math.min(config.worldWidth, x));
    y = Math.max(0, Math.min(config.worldHeight, y));
    
    // 根据波次增加敌人速度
    const baseSpeed = 0.45;
    const speedMultiplier = getEnemySpeedMultiplier();
    const enemySpeed = baseSpeed * speedMultiplier;
    
    let enemyType = 'basic';
    
    // 训练模式：只生成指定类型的敌人
    if (gameState.trainingMode) {
        if (gameState.trainingEnemy === 'eliteDasher') {
            enemyType = 'eliteDasher';
        } else if (gameState.trainingEnemy === 'basic') {
            enemyType = 'basic';
        } else if (gameState.trainingEnemy === 'mixed') {
            // 混合模式，正常生成
            const rand = Math.random();
            if (gameState.wave >= 10) {
                if (rand < 0.5) enemyType = 'basic';
                else if (rand < 0.58) enemyType = 'fast';
                else if (rand < 0.66) enemyType = 'tank';
                else if (rand < 0.74) enemyType = 'sniper';
                else if (rand < 0.82) enemyType = 'brute';
                else if (rand < 0.88) enemyType = 'shooter';
                else if (rand < 0.94) enemyType = 'artillery';
                else if (rand < 0.97) enemyType = 'ranger';
                else enemyType = 'eliteDasher';
            } else if (gameState.wave >= 7) {
                if (rand < 0.55) enemyType = 'basic';
                else if (rand < 0.62) enemyType = 'fast';
                else if (rand < 0.69) enemyType = 'tank';
                else if (rand < 0.76) enemyType = 'sniper';
                else if (rand < 0.83) enemyType = 'brute';
                else if (rand < 0.88) enemyType = 'shooter';
                else if (rand < 0.94) enemyType = 'artillery';
                else if (rand < 0.98) enemyType = 'ranger';
                else enemyType = 'eliteDasher';
            } else if (gameState.wave >= 5) {
                if (rand < 0.6) enemyType = 'basic';
                else if (rand < 0.68) enemyType = 'fast';
                else if (rand < 0.76) enemyType = 'tank';
                else if (rand < 0.82) enemyType = 'sniper';
                else if (rand < 0.88) enemyType = 'brute';
                else if (rand < 0.94) enemyType = 'shooter';
                else if (rand < 0.985) enemyType = 'artillery';
                else enemyType = 'eliteDasher';
            } else if (gameState.wave >= 4) {
                if (rand < 0.65) enemyType = 'basic';
                else if (rand < 0.73) enemyType = 'fast';
                else if (rand < 0.81) enemyType = 'tank';
                else if (rand < 0.88) enemyType = 'sniper';
                else if (rand < 0.94) enemyType = 'brute';
                else enemyType = 'shooter';
            } else if (gameState.wave >= 3) {
                if (rand < 0.7) enemyType = 'basic';
                else if (rand < 0.8) enemyType = 'fast';
                else if (rand < 0.88) enemyType = 'tank';
                else if (rand < 0.94) enemyType = 'sniper';
                else enemyType = 'brute';
            } else if (gameState.wave >= 2) {
                if (rand < 0.75) enemyType = 'basic';
                else if (rand < 0.88) enemyType = 'fast';
                else enemyType = 'tank';
            }
        }
    } else {
        // 正常模式：根据波次选择敌人类型
        const rand = Math.random();
        
        if (gameState.wave >= 10) {
            if (rand < 0.5) enemyType = 'basic';
            else if (rand < 0.58) enemyType = 'fast';
            else if (rand < 0.66) enemyType = 'tank';
            else if (rand < 0.74) enemyType = 'sniper';
            else if (rand < 0.82) enemyType = 'brute';
            else if (rand < 0.88) enemyType = 'shooter';
            else if (rand < 0.94) enemyType = 'artillery';
            else if (rand < 0.97) enemyType = 'ranger';
            else enemyType = 'eliteDasher';
        } else if (gameState.wave >= 7) {
            if (rand < 0.55) enemyType = 'basic';
            else if (rand < 0.62) enemyType = 'fast';
            else if (rand < 0.69) enemyType = 'tank';
            else if (rand < 0.76) enemyType = 'sniper';
            else if (rand < 0.83) enemyType = 'brute';
            else if (rand < 0.88) enemyType = 'shooter';
            else if (rand < 0.94) enemyType = 'artillery';
            else if (rand < 0.98) enemyType = 'ranger';
            else enemyType = 'eliteDasher';
        } else if (gameState.wave >= 5) {
            if (rand < 0.6) enemyType = 'basic';
            else if (rand < 0.68) enemyType = 'fast';
            else if (rand < 0.76) enemyType = 'tank';
            else if (rand < 0.82) enemyType = 'sniper';
            else if (rand < 0.88) enemyType = 'brute';
            else if (rand < 0.94) enemyType = 'shooter';
            else if (rand < 0.985) enemyType = 'artillery';
            else enemyType = 'eliteDasher';
        } else if (gameState.wave >= 4) {
            if (rand < 0.65) enemyType = 'basic';
            else if (rand < 0.73) enemyType = 'fast';
            else if (rand < 0.81) enemyType = 'tank';
            else if (rand < 0.88) enemyType = 'sniper';
            else if (rand < 0.94) enemyType = 'brute';
            else enemyType = 'shooter';
        } else if (gameState.wave >= 3) {
            if (rand < 0.7) enemyType = 'basic';
            else if (rand < 0.8) enemyType = 'fast';
            else if (rand < 0.88) enemyType = 'tank';
            else if (rand < 0.94) enemyType = 'sniper';
            else enemyType = 'brute';
        } else if (gameState.wave >= 2) {
            if (rand < 0.75) enemyType = 'basic';
            else if (rand < 0.88) enemyType = 'fast';
            else enemyType = 'tank';
        }
    }
    
    // 创建敌人实例
    if (enemyType === 'eliteDasher') {
        gameState.enemies.push(new EliteDasher(x, y, enemySpeed));
    } else {
        gameState.enemies.push(new Enemy(x, y, enemySpeed, enemyType));
    }
}

// 获取当前敌人生成间隔（随波次减少）
function getSpawnInterval() {
    const baseInterval = 120; // 初始2秒
    const minInterval = 15; // 最小约0.25秒（更快）
    const waveReduction = (gameState.wave - 1) * 12; // 每波减少12帧（更激进）
    return Math.max(minInterval, baseInterval - waveReduction);
}

// 获取敌人速度倍率（随波次增加）
function getEnemySpeedMultiplier() {
    return 1 + (gameState.wave - 1) * 0.15; // 每波增加15%速度
}

// 更新波次系统
function updateWaveSystem() {
    if (gameState.isReviving || gameState.paused) return;
    
    // 中场休息状态
    if (gameState.waveResting) {
        // 更新商店光球
        if (gameState.shopOrb) {
            gameState.shopOrb.update();
        }
        return;
    }
    
    // 波次清场动画
    if (gameState.waveClearing) {
        gameState.waveClearProgress += 0.02;
        
        // 清场冲击波
        const clearRadius = gameState.waveClearProgress * 1500;
        
        for (let i = gameState.enemies.length - 1; i >= 0; i--) {
            const enemy = gameState.enemies[i];
            const dist = Math.hypot(enemy.x - gameState.player.x, enemy.y - gameState.player.y);
            
            if (dist < clearRadius) {
                // 创建消失粒子
                for (let k = 0; k < 20; k++) {
                    const angle = Math.random() * Math.PI * 2;
                    const speed = 3 + Math.random() * 5;
                    gameState.particles.push(new Particle(
                        enemy.x,
                        enemy.y,
                        '#00ffff',
                        angle,
                        speed
                    ));
                }
                
                gameState.enemies.splice(i, 1);
            }
        }
        
        // 清场完成，进入休息状态
        if (gameState.waveClearProgress >= 1) {
            gameState.waveClearing = false;
            gameState.waveClearProgress = 0;
            gameState.waveResting = true;
            
            // 生成商店光球在玩家前方
            const orbDistance = 150;
            gameState.shopOrb = new ShopOrb(
                gameState.player.x + orbDistance,
                gameState.player.y
            );
            
            console.log(`[波次] 第 ${gameState.wave} 波完成，进入休息`);
        }
        
        return;
    }
    
    // 波次倒计时
    gameState.waveTimer++;
    if (gameState.waveTimer >= 60) {
        gameState.waveTimer = 0;
        gameState.waveTime--;
        
        // 倒计时最多为0
        if (gameState.waveTime < 0) {
            gameState.waveTime = 0;
        }
        
        // 倒计时结束，触发清场
        if (gameState.waveTime === 0 && !gameState.waveClearing) {
            console.log(`[波次] 第 ${gameState.wave} 波结束，清场开始`);
            gameState.waveClearing = true;
            gameState.waveClearProgress = 0;
            
            // 播放清场音效
            if (typeof playGlassBreakSound === 'function') {
                playGlassBreakSound(0.6);
            }
        }
    }
}

// 开始下一波
function startNextWave() {
    console.log('[波次] 开始下一波');
    gameState.waveResting = false;
    gameState.shopOrb = null;
    gameState.wave++;
    gameState.waveTime = 60;
    gameState.waveTimer = 0;
    
    // 触发延迟效果
    triggerDelayedEffects();
    
    console.log(`[波次] 进入第 ${gameState.wave} 波`);
    
    // 第三波开始时强制生成至少1个精英冲刺者
    if (gameState.wave === 3) {
        console.log('[波次] 第三波！强制生成精英冲刺者');
        
        // 在玩家前方生成精英冲刺者
        const spawnDistance = 300;
        const angle = Math.random() * Math.PI * 2;
        const x = gameState.player.x + Math.cos(angle) * spawnDistance;
        const y = gameState.player.y + Math.sin(angle) * spawnDistance;
        
        // 确保在世界边界内
        const clampedX = Math.max(50, Math.min(config.worldWidth - 50, x));
        const clampedY = Math.max(50, Math.min(config.worldHeight - 50, y));
        
        const baseSpeed = 0.45;
        const speedMultiplier = getEnemySpeedMultiplier();
        const enemySpeed = baseSpeed * speedMultiplier;
        
        gameState.enemies.push(new EliteDasher(clampedX, clampedY, enemySpeed));
        console.log('[波次] 精英冲刺者已生成');
    }
}

// 触发延迟效果
function triggerDelayedEffects() {
    for (let i = gameState.delayedEffects.length - 1; i >= 0; i--) {
        const delayedEffect = gameState.delayedEffects[i];
        
        if (delayedEffect.triggerWave === gameState.wave) {
            console.log(`[延迟效果] 触发: ${delayedEffect.name}`);
            delayedEffect.effect();
            
            // 如果不是持续性负面效果，移除
            if (!delayedEffect.isNegative || delayedEffect.triggerWave === gameState.wave) {
                gameState.delayedEffects.splice(i, 1);
            }
        }
    }
}

// 绘制波次UI
function drawWaveUI() {
    // 训练模式显示特殊UI
    if (gameState.trainingMode) {
        ctx.save();
        
        // 训练模式标题
        ctx.font = 'bold 28px Courier New';
        ctx.fillStyle = '#ffaa00';
        ctx.shadowBlur = 20;
        ctx.shadowColor = '#ffaa00';
        ctx.textAlign = 'left';
        ctx.fillText('训练模式', 20, 50);
        
        // 自动振刀状态
        if (gameState.autoParry) {
            ctx.font = 'bold 20px Courier New';
            ctx.fillStyle = '#00ff88';
            ctx.shadowBlur = 15;
            ctx.shadowColor = '#00ff88';
            ctx.fillText('自动振刀: 开启', 20, 80);
        } else {
            ctx.font = '18px Courier New';
            ctx.fillStyle = '#888888';
            ctx.shadowBlur = 10;
            ctx.fillText('按 K 开启自动振刀', 20, 80);
        }
        
        // 训练对象
        let enemyName = '';
        if (gameState.trainingEnemy === 'eliteDasher') enemyName = '精英冲刺者';
        else if (gameState.trainingEnemy === 'basic') enemyName = '基础敌人';
        else if (gameState.trainingEnemy === 'mixed') enemyName = '混合训练';
        
        ctx.font = '16px Courier New';
        ctx.fillStyle = '#00aaff';
        ctx.shadowBlur = 10;
        ctx.fillText(`训练对象: ${enemyName}`, 20, 105);
        
        ctx.restore();
        return;
    }
    
    ctx.save();
    
    // 波次信息（左上角，在生命值下方）
    const waveX = 20;
    const waveY = 120;
    
    ctx.font = 'bold 24px Courier New';
    ctx.fillStyle = '#00ffff';
    ctx.shadowBlur = 15;
    ctx.shadowColor = '#00ffff';
    ctx.textAlign = 'left';
    ctx.fillText(`波次 ${gameState.wave}`, waveX, waveY);
    
    // 休息状态提示
    if (gameState.waveResting) {
        ctx.font = 'bold 28px Courier New';
        ctx.fillStyle = '#ffaa00';
        ctx.shadowBlur = 20;
        ctx.shadowColor = '#ffaa00';
        ctx.fillText('中场休息', waveX, waveY + 35);
        
        // 屏幕中上方提示
        ctx.textAlign = 'center';
        ctx.font = 'bold 24px Courier New';
        ctx.fillStyle = '#00ffff';
        ctx.shadowBlur = 15;
        ctx.fillText('按 R 开始下一波', config.width / 2, 50);
        
        ctx.restore();
        return;
    }
    
    // 倒计时（根据剩余时间改变颜色）
    let timeColor = '#00ff88';
    if (gameState.waveTime <= 10) {
        timeColor = '#ff3366';
    } else if (gameState.waveTime <= 20) {
        timeColor = '#ffaa00';
    }
    
    ctx.font = 'bold 32px Courier New';
    ctx.fillStyle = timeColor;
    ctx.shadowBlur = 20;
    ctx.shadowColor = timeColor;
    ctx.fillText(`${gameState.waveTime}s`, waveX, waveY + 35);
    
    // 倒计时进度条
    const barWidth = 200;
    const barHeight = 8;
    const barX = waveX;
    const barY = waveY + 45;
    const progress = gameState.waveTime / 60;
    
    // 背景
    ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.fillRect(barX, barY, barWidth, barHeight);
    
    // 进度
    ctx.fillStyle = timeColor;
    ctx.shadowBlur = 10;
    ctx.fillRect(barX, barY, barWidth * progress, barHeight);
    
    ctx.restore();
}

// 绘制波次清场特效
function drawWaveClearEffect() {
    if (!gameState.waveClearing) return;
    
    const screenPos = worldToScreen(gameState.player.x, gameState.player.y);
    const radius = gameState.waveClearProgress * 1500;
    
    ctx.save();
    
    // 清场冲击波环
    for (let i = 0; i < 5; i++) {
        const ringRadius = radius - i * 50;
        if (ringRadius > 0) {
            const alpha = (1 - gameState.waveClearProgress) * (0.8 - i * 0.15);
            
            ctx.globalAlpha = alpha;
            ctx.strokeStyle = '#00ffff';
            ctx.lineWidth = 10 - i * 1.5;
            ctx.shadowBlur = 30 + i * 10;
            ctx.shadowColor = '#00ffff';
            
            ctx.beginPath();
            ctx.arc(screenPos.x, screenPos.y, ringRadius, 0, Math.PI * 2);
            ctx.stroke();
        }
    }
    
    // 中心文字
    if (gameState.waveClearProgress < 0.5) {
        const textAlpha = 1 - gameState.waveClearProgress * 2;
        ctx.globalAlpha = textAlpha;
        ctx.font = 'bold 48px Courier New';
        ctx.fillStyle = '#00ffff';
        ctx.shadowBlur = 40;
        ctx.shadowColor = '#00ffff';
        ctx.textAlign = 'center';
        ctx.fillText(`第 ${gameState.wave} 波完成！`, config.width / 2, config.height / 2);
        
        ctx.font = 'bold 32px Courier New';
        ctx.fillText(`中场休息`, config.width / 2, config.height / 2 + 50);
    }
    
    ctx.restore();
}

// 绘制网格背景
function drawGrid() {
    const gridSize = 50;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.lineWidth = 1;
    
    // 计算可见网格范围
    const startX = Math.floor(camera.x / gridSize) * gridSize;
    const startY = Math.floor(camera.y / gridSize) * gridSize;
    const endX = camera.x + config.width;
    const endY = camera.y + config.height;
    
    // 绘制垂直线
    for (let x = startX; x <= endX; x += gridSize) {
        const screenX = x - camera.x;
        ctx.beginPath();
        ctx.moveTo(screenX, 0);
        ctx.lineTo(screenX, config.height);
        ctx.stroke();
    }
    
    // 绘制水平线
    for (let y = startY; y <= endY; y += gridSize) {
        const screenY = y - camera.y;
        ctx.beginPath();
        ctx.moveTo(0, screenY);
        ctx.lineTo(config.width, screenY);
        ctx.stroke();
    }
    
    // 绘制世界边界
    ctx.strokeStyle = 'rgba(0, 255, 136, 0.3)';
    ctx.lineWidth = 3;
    ctx.strokeRect(-camera.x, -camera.y, config.worldWidth, config.worldHeight);
}

// 背景粒子类
class BackgroundParticle {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.size = 1 + Math.random() * 2;
        this.alpha = 0.1 + Math.random() * 0.2;
        this.speed = 0.1 + Math.random() * 0.3;
        this.angle = Math.random() * Math.PI * 2;
        this.vx = Math.cos(this.angle) * this.speed;
        this.vy = Math.sin(this.angle) * this.speed;
        this.life = 0;
        this.maxLife = 300 + Math.random() * 300; // 5-10秒
        this.color = this.getRandomColor();
    }
    
    getRandomColor() {
        const colors = [
            'rgba(0, 255, 136, ',  // 青绿色
            'rgba(0, 255, 255, ',  // 青色
            'rgba(255, 0, 255, ',  // 紫色
            'rgba(255, 255, 0, ',  // 黄色
        ];
        return colors[Math.floor(Math.random() * colors.length)];
    }
    
    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.life++;
        
        // 边界检查 - 循环回到另一边
        if (this.x < 0) this.x = config.worldWidth;
        if (this.x > config.worldWidth) this.x = 0;
        if (this.y < 0) this.y = config.worldHeight;
        if (this.y > config.worldHeight) this.y = 0;
    }
    
    draw() {
        const screenPos = worldToScreen(this.x, this.y);
        
        // 只绘制在屏幕内的粒子
        if (screenPos.x < -10 || screenPos.x > config.width + 10 ||
            screenPos.y < -10 || screenPos.y > config.height + 10) {
            return;
        }
        
        ctx.save();
        
        // 微弱的发光效果
        const fadeAlpha = this.life < 60 ? this.life / 60 : 
                         (this.life > this.maxLife - 60 ? (this.maxLife - this.life) / 60 : 1);
        const finalAlpha = this.alpha * fadeAlpha;
        
        ctx.shadowBlur = 3;
        ctx.shadowColor = this.color + finalAlpha + ')';
        ctx.fillStyle = this.color + finalAlpha + ')';
        
        ctx.beginPath();
        ctx.arc(screenPos.x, screenPos.y, this.size, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.restore();
    }
    
    isDead() {
        return this.life >= this.maxLife;
    }
}

// 初始化背景粒子
function initBackgroundParticles() {
    gameState.backgroundParticles = [];
    const particleCount = 150; // 150个背景粒子
    
    for (let i = 0; i < particleCount; i++) {
        const x = Math.random() * config.worldWidth;
        const y = Math.random() * config.worldHeight;
        gameState.backgroundParticles.push(new BackgroundParticle(x, y));
    }
}

// 更新背景粒子
function updateBackgroundParticles() {
    // 更新现有粒子
    for (let i = gameState.backgroundParticles.length - 1; i >= 0; i--) {
        const particle = gameState.backgroundParticles[i];
        particle.update();
        
        if (particle.isDead()) {
            gameState.backgroundParticles.splice(i, 1);
        }
    }
    
    // 保持粒子数量
    while (gameState.backgroundParticles.length < 150) {
        const x = Math.random() * config.worldWidth;
        const y = Math.random() * config.worldHeight;
        gameState.backgroundParticles.push(new BackgroundParticle(x, y));
    }
}

// 绘制背景粒子
function drawBackgroundParticles() {
    for (const particle of gameState.backgroundParticles) {
        particle.draw();
    }
}

// 近战攻击
function performMeleeAttack() {
    if (gameState.player.meleeCooldown > 0 || !gameState.canControl || gameState.player.isCharging) return;
    
    const isCritical = gameState.criticalReady;
    
    console.log(`[攻击] 开始攻击${isCritical ? ' - 暴击！' : ''}，当前血量: ${gameState.player.health.toFixed(1)}, 连杀: ${gameState.killStreak}`);
    
    if (isCritical) {
        // 触发暴击
        triggerCriticalStrike();
        return;
    }
    
    // 播放近战攻击音效
    if (typeof playMeleeSound === 'function') {
        playMeleeSound();
    }
    
    gameState.player.meleeCooldown = gameState.player.meleeMaxCooldown;
    gameState.player.attackAnimProgress = 1;
    gameState.player.attackAnimFrame = 30; // 延长动画帧数
    
    // 获取玩家朝向（鼠标方向）
    const playerAngle = Math.atan2(
        gameState.mouseWorldY - gameState.player.y,
        gameState.mouseWorldX - gameState.player.x
    );
    
    // 应用攻击范围加成
    const finalRange = gameState.player.meleeRange + gameState.playerUpgrades.meleeRangeBonus;
    
    // 创建攻击拖尾效果
    const attackArc = Math.PI * 2 / 3; // 120度
    for (let i = 0; i < 5; i++) {
        gameState.player.attackTrails.push({
            startAngle: -attackArc / 2,
            endAngle: attackArc / 2,
            radius: finalRange - i * 15,
            color: '#00ffff',
            alpha: 1,
            life: 20 - i * 3,
            maxLife: 20 - i * 3
        });
    }
    
    let hitCount = 0;
    let killedCount = 0;
    
    // 120度扇形攻击检测
    for (let i = gameState.enemies.length - 1; i >= 0; i--) {
        const enemy = gameState.enemies[i];
        const dx = enemy.x - gameState.player.x;
        const dy = enemy.y - gameState.player.y;
        const dist = Math.hypot(dx, dy);
        
        if (dist < finalRange) {
            // 计算敌人相对于玩家朝向的角度
            const enemyAngle = Math.atan2(dy, dx);
            let angleDiff = enemyAngle - playerAngle;
            
            // 标准化角度到 -PI 到 PI
            while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
            while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
            
            // 检查是否在120度扇形范围内
            if (Math.abs(angleDiff) <= attackArc / 2) {
                // 精英冲刺者特殊处理
                if (enemy instanceof EliteDasher) {
                    // 播放击中音效
                    if (typeof playHitSound === 'function') {
                        playHitSound();
                    }
                    
                    // 如果正在准备或闪光，打断它
                    if (enemy.state === 'preparing' || enemy.state === 'flashing') {
                        enemy.interrupt();
                        console.log('[攻击] 打断精英冲刺者');
                    } else {
                        // 其他状态下，延迟冲刺时间
                        enemy.onHit();
                    }
                    
                    // 击中粒子效果
                    for (let k = 0; k < 10; k++) {
                        gameState.particles.push(new Particle(
                            enemy.x + (Math.random() - 0.5) * enemy.size,
                            enemy.y + (Math.random() - 0.5) * enemy.size,
                            '#ffaa00',
                            Math.random() * Math.PI * 2,
                            3 + Math.random() * 4
                        ));
                    }
                    
                    // 精英冲刺者无敌，不造成伤害，跳过后续处理
                    continue;
                }
                
                const finalDamage = applyAttackModifiers(gameState.player.meleeDamage);
                enemy.health -= finalDamage;
                hitCount++;
                
                // 记录统计
                gameState.stats.meleeHits++;
                gameState.stats.totalDamage += finalDamage;
                
                // 播放击中音效
                if (typeof playHitSound === 'function') {
                    playHitSound();
                }
                
                // 击退效果
                const angle = Math.atan2(enemy.y - gameState.player.y, enemy.x - gameState.player.x);
                const knockbackDistance = 50; // 增加击退距离
                enemy.x += Math.cos(angle) * knockbackDistance;
                enemy.y += Math.sin(angle) * knockbackDistance;
                
                // 击中粒子效果（更多粒子）
                for (let k = 0; k < 18; k++) {
                    gameState.particles.push(new Particle(
                        enemy.x + (Math.random() - 0.5) * enemy.size,
                        enemy.y + (Math.random() - 0.5) * enemy.size,
                        '#00ffff',
                        Math.random() * Math.PI * 2,
                        4 + Math.random() * 5
                    ));
                }
                
                if (enemy.health <= 0) {
                    // 掉落经验球
                    dropExpOrb(enemy.x, enemy.y, 10);
                    
                    // 记录击杀
                    gameState.stats.killCount++;
                    
                    // 吸血效果
                    applyVampiricHealing();
                    
                    triggerEnemyShatter(enemy);
                    gameState.enemies.splice(i, 1);
                    killedCount++;
                    
                    // 增加连杀数
                    gameState.killStreak++;
                    console.log(`[连杀] 当前连杀: ${gameState.killStreak}`);
                    
                    // 检查是否达到暴击条件
                    if (gameState.killStreak >= gameState.playerUpgrades.criticalThreshold) {
                        gameState.criticalReady = true;
                        console.log('[暴击] 暴击准备就绪！下次攻击将触发暴击！');
                    }
                    
                    gameState.killShake = 15;
                    gameState.screenShake = 20;
                }
            }
        }
    }
    
    if (hitCount > 0) {
        console.log(`[攻击] 命中 ${hitCount} 个敌人，击杀 ${killedCount} 个`);
    }
}

// 振刀（Parry）- 击杀精英冲刺者
function performParry() {
    console.log('[振刀] 尝试振刀');
    
    let parrySuccess = false;
    let parriedEnemy = null;
    
    // 检测是否有精英冲刺者在振刀窗口期
    for (let i = gameState.enemies.length - 1; i >= 0; i--) {
        const enemy = gameState.enemies[i];
        
        // 只有EliteDasher才能被振刀（冲刺阶段）
        if (enemy instanceof EliteDasher && enemy.state === 'dashing' && enemy.canBeParried) {
            const dist = Math.hypot(enemy.x - gameState.player.x, enemy.y - gameState.player.y);
            
            // 振刀范围检测（需要在一定范围内）
            if (dist < 300) {
                console.log('[振刀] 成功！击杀精英冲刺者');
                parrySuccess = true;
                parriedEnemy = enemy;
                
                // 播放振刀音效（只在成功时播放）
                if (typeof playParrySound === 'function') {
                    playParrySound();
                }
                
                // 将精英位置调整到玩家附近（视觉效果）
                const angleToPlayer = Math.atan2(gameState.player.y - enemy.y, gameState.player.x - enemy.x);
                const closeDistance = 50; // 距离玩家50像素
                enemy.x = gameState.player.x - Math.cos(angleToPlayer) * closeDistance;
                enemy.y = gameState.player.y - Math.sin(angleToPlayer) * closeDistance;
                
                // 调用精英的parry方法
                enemy.parry();
                
                // 镜头特写效果
                gameState.criticalZoom = 1;
                gameState.criticalZoomTarget = 1.8; // 更强的放大效果
                gameState.parryZoomDuration = 60; // 1秒镜头特写
                
                // 慢放效果（立即触发）
                gameState.timeScale = 0.2;
                gameState.parrySlowDuration = 120; // 2秒慢放
                
                // 强烈震动
                gameState.screenShake = 80;
                
                // 火星迸裂特效（金属碰撞）
                for (let k = 0; k < 50; k++) {
                    const angle = Math.random() * Math.PI * 2;
                    const speed = 8 + Math.random() * 12;
                    const spark = new Particle(
                        enemy.x,
                        enemy.y,
                        Math.random() > 0.5 ? '#ffaa00' : '#ff6600', // 橙黄色火星
                        angle,
                        speed
                    );
                    spark.size = 2 + Math.random() * 3;
                    spark.life = 20 + Math.random() * 20; // 短暂的生命周期
                    gameState.particles.push(spark);
                }
                
                // 白色闪光（碰撞瞬间）
                for (let k = 0; k < 20; k++) {
                    const angle = Math.random() * Math.PI * 2;
                    const speed = 5 + Math.random() * 8;
                    const flash = new Particle(
                        enemy.x,
                        enemy.y,
                        '#ffffff',
                        angle,
                        speed
                    );
                    flash.size = 3 + Math.random() * 4;
                    flash.life = 15;
                    gameState.particles.push(flash);
                }
                
                // 蓝色粒子爆炸
                for (let k = 0; k < 100; k++) {
                    const angle = Math.random() * Math.PI * 2;
                    const speed = 5 + Math.random() * 10;
                    gameState.particles.push(new Particle(
                        enemy.x,
                        enemy.y,
                        '#00aaff',
                        angle,
                        speed
                    ));
                }
                
                // 蓝色碎片效果
                for (let k = 0; k < 30; k++) {
                    const angle = Math.random() * Math.PI * 2;
                    const speed = 3 + Math.random() * 8;
                    const shard = new Particle(
                        enemy.x,
                        enemy.y,
                        '#0088ff',
                        angle,
                        speed
                    );
                    shard.size = 3 + Math.random() * 5;
                    gameState.particles.push(shard);
                }
                
                // AOE伤害 - 对附近敌人造成伤害
                const aoeRadius = 200;
                const aoeDamage = 100;
                
                for (let j = gameState.enemies.length - 1; j >= 0; j--) {
                    if (j === i) continue; // 跳过被振刀的敌人
                    
                    const otherEnemy = gameState.enemies[j];
                    const aoeDist = Math.hypot(otherEnemy.x - enemy.x, otherEnemy.y - enemy.y);
                    
                    if (aoeDist < aoeRadius) {
                        otherEnemy.health -= aoeDamage;
                        
                        // AOE击中粒子
                        for (let k = 0; k < 15; k++) {
                            gameState.particles.push(new Particle(
                                otherEnemy.x,
                                otherEnemy.y,
                                '#00ccff',
                                Math.random() * Math.PI * 2,
                                3 + Math.random() * 5
                            ));
                        }
                        
                        if (otherEnemy.health <= 0) {
                            // 掉落经验球
                            dropExpOrb(otherEnemy.x, otherEnemy.y, 20);
                            
                            // 记录击杀
                            gameState.stats.killCount++;
                            
                            triggerEnemyShatter(otherEnemy);
                            gameState.enemies.splice(j, 1);
                            
                            if (j < i) i--; // 调整索引
                        }
                    }
                }
                
                // 掉落大量经验球
                dropExpOrb(enemy.x, enemy.y, 100);
                
                // 记录击杀
                gameState.stats.killCount++;
                
                // 移除精英敌人
                gameState.enemies.splice(i, 1);
                
                break; // 一次只能振刀一个敌人
            }
        }
    }
    
    if (!parrySuccess) {
        console.log('[振刀] 失败 - 没有精英在振刀窗口期或不在范围内');
        // 振刀失败不播放音效，也不产生特效
    }
}

// 触发暴击
function triggerCriticalStrike() {
    console.log('[暴击] ========== 暴击触发！==========');
    
    // 记录暴击统计
    gameState.stats.criticalHits++;
    
    // 重置连杀和暴击状态
    gameState.killStreak = 0;
    gameState.criticalReady = false;
    gameState.criticalActive = true;
    gameState.criticalDuration = 120; // 2秒暴击效果
    
    // 慢放效果（不影响音乐）
    gameState.timeScale = 0.3;
    
    // 镜头特写 - 放大效果
    gameState.criticalZoom = 1;
    gameState.criticalZoomTarget = 1.5; // 放大到1.5倍
    
    // 强烈镜头震动
    gameState.deathShake = 60;
    gameState.screenShake = 60;
    
    // 攻击动画
    gameState.player.meleeCooldown = gameState.player.meleeMaxCooldown;
    gameState.player.attackAnimProgress = 1;
    gameState.player.attackAnimFrame = 30;
    gameState.player.attackAngle = 0;
    
    // 初始化冲击波系统 - 三层纯黄色由深到浅
    gameState.criticalShockwave = {
        active: true,
        radius: 0,
        maxRadius: 500,
        speed: 8,
        rings: []
    };
    
    // 创建三层纯黄色冲击波环（由深到浅）
    const baseHue = 60; // 纯黄色
    const baseSaturation = 100;
    
    for (let i = 0; i < 3; i++) {
        const lightness = 40 + i * 20; // 40%, 60%, 80% - 由深到浅
        gameState.criticalShockwave.rings.push({
            radius: 0,
            delay: i * 5, // 延迟触发，形成波浪效果
            alpha: 1,
            width: 20 - i * 3, // 20, 17, 14
            color: `hsl(${baseHue}, ${baseSaturation}%, ${lightness}%)`
        });
    }
    
    console.log('[暴击] 冲击波已触发！');
}

// 更新暴击状态
function updateCriticalStrike() {
    if (!gameState.criticalActive) return;
    
    gameState.criticalDuration--;
    
    // 更新镜头缩放
    if (gameState.criticalZoom !== undefined) {
        // 前半段放大
        if (gameState.criticalDuration > 60) {
            gameState.criticalZoom += (gameState.criticalZoomTarget - gameState.criticalZoom) * 0.1;
        } else {
            // 后半段恢复
            gameState.criticalZoom += (1 - gameState.criticalZoom) * 0.08;
        }
    }
    
    // 更新冲击波
    if (gameState.criticalShockwave && gameState.criticalShockwave.active) {
        gameState.criticalShockwave.radius += gameState.criticalShockwave.speed;
        
        // 更新每个环
        gameState.criticalShockwave.rings.forEach(ring => {
            if (ring.delay > 0) {
                ring.delay--;
            } else {
                ring.radius += gameState.criticalShockwave.speed;
                ring.alpha = 1 - (ring.radius / gameState.criticalShockwave.maxRadius);
            }
        });
        
        // 冲击波伤害检测
        for (let i = gameState.enemies.length - 1; i >= 0; i--) {
            const enemy = gameState.enemies[i];
            const dist = Math.hypot(enemy.x - gameState.player.x, enemy.y - gameState.player.y);
            
            // 检查是否在冲击波范围内
            if (dist < gameState.criticalShockwave.radius && dist > gameState.criticalShockwave.radius - 100) {
                // 秒杀敌人
                enemy.health = -999;
                
                // 掉落经验球
                dropExpOrb(enemy.x, enemy.y, 50);
                
                // 触发碎裂
                triggerEnemyShatter(enemy);
                gameState.enemies.splice(i, 1);
                
                // 播放击杀音效
                if (typeof playGlassBreakSound === 'function') {
                    playGlassBreakSound(0.4);
                }
            }
        }
        
        // 冲击波结束
        if (gameState.criticalShockwave.radius > gameState.criticalShockwave.maxRadius) {
            gameState.criticalShockwave.active = false;
        }
    }
    
    if (gameState.criticalDuration <= 0) {
        // 暴击结束
        console.log('[暴击] 暴击效果结束');
        gameState.criticalActive = false;
        gameState.timeScale = 1;
        gameState.criticalZoom = 1;
        gameState.criticalShockwave = null;
    }
}
function startCharging() {
    if (!gameState.canControl || gameState.player.isCharging) return;
    
    console.log('[激光] 开始蓄力');
    gameState.player.isCharging = true;
    gameState.player.chargeTime = 0;
    
    // 记录开始蓄力时的角度
    const worldMouse = screenToWorld(mouse.x, mouse.y);
    gameState.player.chargingAngle = Math.atan2(
        worldMouse.y - gameState.player.y,
        worldMouse.x - gameState.player.x
    );
}

// 更新蓄力
function updateCharging() {
    if (!gameState.player.isCharging) return;
    
    // 应用蓄力速度加成
    const chargeSpeedMultiplier = 1 + gameState.playerUpgrades.chargeSpeedBonus;
    gameState.player.chargeTime += chargeSpeedMultiplier;
    
    // 更新瞄准角度（蓄力时可以转向）
    const worldMouse = screenToWorld(mouse.x, mouse.y);
    gameState.player.chargingAngle = Math.atan2(
        worldMouse.y - gameState.player.y,
        worldMouse.x - gameState.player.x
    );
    
    // 限制最大蓄力时间
    if (gameState.player.chargeTime > gameState.player.maxChargeTime) {
        gameState.player.chargeTime = gameState.player.maxChargeTime;
    }
}

// 释放激光
function releaseLaser() {
    if (!gameState.player.isCharging) return;
    
    const chargeTime = gameState.player.chargeTime;
    let level = 1;
    let damage = 10;
    let width = 15;
    
    // 根据蓄力时间确定激光等级
    if (chargeTime >= 240) { // 4秒
        level = 3;
        damage = 50;
        width = 40;
        console.log('[激光] 释放高强度激光！');
    } else if (chargeTime >= 180) { // 3秒
        level = 2;
        damage = 25;
        width = 25;
        console.log('[激光] 释放中度激光！');
    } else if (chargeTime >= 120) { // 2秒
        level = 1;
        damage = 10;
        width = 15;
        console.log('[激光] 释放轻度激光');
    } else {
        console.log('[激光] 蓄力不足，取消释放');
        gameState.player.isCharging = false;
        gameState.player.chargeTime = 0;
        return;
    }
    
    // 播放激光音效
    if (typeof playLaserSound === 'function') {
        playLaserSound(level);
    }
    
    // 发射激光
    gameState.player.laserFiring = true;
    gameState.player.laserDuration = gameState.player.laserMaxDuration;
    gameState.player.laserLevel = level;
    gameState.player.isCharging = false;
    gameState.player.chargeTime = 0;
    
    // 激光伤害检测 - 整个地图范围
    const laserLength = Math.max(config.worldWidth, config.worldHeight) * 2;
    const angle = gameState.player.chargingAngle;
    let hitCount = 0;
    let killedCount = 0;
    
    for (let i = gameState.enemies.length - 1; i >= 0; i--) {
        const enemy = gameState.enemies[i];
        
        // 计算敌人到激光射线的距离
        const dx = enemy.x - gameState.player.x;
        const dy = enemy.y - gameState.player.y;
        const dist = Math.hypot(dx, dy);
        
        if (dist > laserLength) continue;
        
        // 计算点到直线的距离
        const enemyAngle = Math.atan2(dy, dx);
        const angleDiff = Math.abs(enemyAngle - angle);
        const perpDist = dist * Math.sin(angleDiff);
        
        if (perpDist < width + enemy.size) {
            // 精英冲刺者特殊处理
            if (enemy instanceof EliteDasher) {
                // 播放击中音效
                if (typeof playHitSound === 'function') {
                    playHitSound();
                }
                
                // 如果正在准备或闪光，打断它
                if (enemy.state === 'preparing' || enemy.state === 'flashing') {
                    enemy.interrupt();
                    console.log('[激光] 打断精英冲刺者');
                } else {
                    // 其他状态下，延迟冲刺时间
                    enemy.onHit();
                }
                
                // 激光击中粒子
                for (let k = 0; k < 15; k++) {
                    gameState.particles.push(new Particle(
                        enemy.x + (Math.random() - 0.5) * enemy.size,
                        enemy.y + (Math.random() - 0.5) * enemy.size,
                        '#ffaa00',
                        Math.random() * Math.PI * 2,
                        4 + Math.random() * 6
                    ));
                }
                
                // 精英冲刺者无敌，不造成伤害，跳过后续处理
                continue;
            }
            
            enemy.health -= damage;
            hitCount++;
            
            // 记录统计
            gameState.stats.laserHits++;
            gameState.stats.totalDamage += damage;
            
            // 播放击中音效
            if (typeof playHitSound === 'function') {
                playHitSound();
            }
            
            console.log(`[激光] 命中敌人，伤害: ${damage}`);
            
            // 激光击中粒子
            for (let k = 0; k < 20; k++) {
                const color = level === 1 ? '#00ffff' : level === 2 ? '#ff00ff' : '#ffff00';
                gameState.particles.push(new Particle(
                    enemy.x + (Math.random() - 0.5) * enemy.size,
                    enemy.y + (Math.random() - 0.5) * enemy.size,
                    color,
                    Math.random() * Math.PI * 2,
                    4 + Math.random() * 6
                ));
            }
            
            if (enemy.health <= 0) {
                // 掉落经验球
                dropExpOrb(enemy.x, enemy.y, 15);
                
                // 记录击杀
                gameState.stats.killCount++;
                
                // 吸血效果
                applyVampiricHealing();
                
                triggerEnemyShatter(enemy);
                gameState.enemies.splice(i, 1);
                killedCount++;
                
                // 增加连杀数
                gameState.killStreak++;
                
                // 检查是否达到暴击条件
                if (gameState.killStreak >= gameState.playerUpgrades.criticalThreshold) {
                    gameState.criticalReady = true;
                    console.log('[暴击] 暴击准备就绪！下次攻击将触发暴击！');
                }
                
                // 激光击杀反馈
                gameState.killShake = 20;
                gameState.screenShake = 30;
            }
        }
    }
    
    console.log(`[激光] 命中 ${hitCount} 个敌人，击杀 ${killedCount} 个`);
}

// 敌人碎裂效果
function triggerEnemyShatter(enemy) {
    // 播放玻璃碎裂音效（音量稍小）
    if (typeof playGlassBreakSound === 'function') {
        playGlassBreakSound(0.3);
    }
    
    // 创建碎片 - 使用完整的对象，包含update和draw方法
    const pieceCount = 12;
    for (let i = 0; i < pieceCount; i++) {
        const angle = (Math.PI * 2 * i) / pieceCount;
        const speed = 4 + Math.random() * 5;
        
        const shard = {
            x: enemy.x,
            y: enemy.y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            size: enemy.size / 4,
            rotation: Math.random() * Math.PI * 2,
            rotationSpeed: (Math.random() - 0.5) * 0.4,
            color: enemy.color,
            life: 40,
            maxLife: 40,
            type: 'shard',
            shape: enemy.shape,
            glowIntensity: 20,
            
            // 添加update方法
            update() {
                this.x += this.vx;
                this.y += this.vy;
                this.vx *= 0.95;
                this.vy *= 0.95;
                this.rotation += this.rotationSpeed;
                this.life--;
            },
            
            // 添加draw方法
            draw() {
                const screenPos = worldToScreen(this.x, this.y);
                const alpha = this.life / this.maxLife;
                
                ctx.save();
                ctx.translate(screenPos.x, screenPos.y);
                ctx.rotate(this.rotation);
                ctx.globalAlpha = alpha;
                
                ctx.shadowBlur = this.glowIntensity * alpha;
                ctx.shadowColor = this.color;
                ctx.strokeStyle = this.color;
                ctx.lineWidth = 2;
                
                // 根据形状绘制碎片
                switch(this.shape) {
                    case 'arrow':
                        ctx.beginPath();
                        ctx.moveTo(this.size * 0.8, 0);
                        ctx.lineTo(-this.size * 0.5, -this.size * 0.6);
                        ctx.lineTo(-this.size * 0.2, 0);
                        ctx.lineTo(-this.size * 0.5, this.size * 0.6);
                        ctx.closePath();
                        ctx.stroke();
                        break;
                    case 'triangle':
                        ctx.beginPath();
                        ctx.moveTo(this.size, 0);
                        ctx.lineTo(-this.size * 0.5, -this.size * 0.866);
                        ctx.lineTo(-this.size * 0.5, this.size * 0.866);
                        ctx.closePath();
                        ctx.stroke();
                        break;
                    case 'square':
                        ctx.strokeRect(-this.size/2, -this.size/2, this.size, this.size);
                        break;
                    case 'diamond':
                        ctx.beginPath();
                        ctx.moveTo(this.size, 0);
                        ctx.lineTo(0, -this.size);
                        ctx.lineTo(-this.size, 0);
                        ctx.lineTo(0, this.size);
                        ctx.closePath();
                        ctx.stroke();
                        break;
                    default:
                        ctx.fillStyle = this.color;
                        ctx.fillRect(-this.size/2, -this.size/2, this.size, this.size);
                }
                
                ctx.restore();
            }
        };
        
        gameState.particles.push(shard);
    }
    
    // 额外的爆炸粒子
    for (let i = 0; i < 20; i++) {
        gameState.particles.push(new Particle(
            enemy.x + (Math.random() - 0.5) * enemy.size,
            enemy.y + (Math.random() - 0.5) * enemy.size,
            enemy.color,
            Math.random() * Math.PI * 2,
            2 + Math.random() * 6
        ));
    }
    
    // 彩色冲击粒子
    for (let i = 0; i < 10; i++) {
        gameState.particles.push(new Particle(
            enemy.x,
            enemy.y,
            `hsl(${Math.random() * 360}, 100%, 70%)`,
            Math.random() * Math.PI * 2,
            3 + Math.random() * 5
        ));
    }
}

// 碰撞检测
function checkCollisions() {
    // 减少无敌帧
    if (gameState.invincibleFrames > 0) {
        gameState.invincibleFrames--;
    }
    
    // 攻击动画期间额外保护
    const isAttacking = gameState.player && gameState.player.attackAnimFrame > 0;
    
    if (isAttacking) {
        // 攻击期间跳过碰撞检测
        return;
    }
    
    // 敌人与玩家
    if (!gameState.isReviving && gameState.canControl && gameState.invincibleFrames <= 0) {
        for (let i = gameState.enemies.length - 1; i >= 0; i--) {
            const enemy = gameState.enemies[i];
            
            // 精英冲刺者：只有冲刺状态造成伤害，其他状态不造成伤害
            if (enemy instanceof EliteDasher && enemy.state !== 'dashing') {
                continue;
            }
            
            const dist = Math.hypot(enemy.x - gameState.player.x, enemy.y - gameState.player.y);
            
            if (dist < enemy.size + gameState.player.size) {
                const oldHealth = gameState.player.health;
                
                // 精英冲刺者在冲刺状态下造成更高伤害
                let damageMultiplier = 1;
                if (enemy instanceof EliteDasher && enemy.state === 'dashing') {
                    damageMultiplier = 2; // 冲刺伤害翻倍
                    console.log('[碰撞] 精英冲刺者冲刺命中！');
                }
                
                // 检查护盾
                if (gameState.playerUpgrades.shieldActive) {
                    console.log('[护盾] 护盾抵挡致命伤害');
                    gameState.playerUpgrades.shieldActive = false;
                    
                    // 护盾破碎特效
                    for (let k = 0; k < 30; k++) {
                        const angle = Math.random() * Math.PI * 2;
                        const speed = 3 + Math.random() * 5;
                        gameState.particles.push(new Particle(
                            gameState.player.x,
                            gameState.player.y,
                            '#00aaff',
                            angle,
                            speed
                        ));
                    }
                    
                    // 击退敌人
                    const angle = Math.atan2(enemy.y - gameState.player.y, enemy.x - gameState.player.x);
                    enemy.x += Math.cos(angle) * 100;
                    enemy.y += Math.sin(angle) * 100;
                    
                    break;
                }
                
                gameState.player.health -= applyDamageModifiers(enemy.damage * damageMultiplier);
                
                // 播放玩家受击音效
                if (typeof playPlayerHitSound === 'function') {
                    playPlayerHitSound();
                }
                
                console.log(`[碰撞] 玩家受伤: ${oldHealth.toFixed(1)} -> ${gameState.player.health.toFixed(1)}, 剩余生命: ${gameState.lives}, 敌人距离: ${dist.toFixed(1)}`);
                
                // 记录被击中的方向
                gameState.lastHitDirection.x = enemy.x - gameState.player.x;
                gameState.lastHitDirection.y = enemy.y - gameState.player.y;
                const hitDist = Math.sqrt(
                    gameState.lastHitDirection.x * gameState.lastHitDirection.x +
                    gameState.lastHitDirection.y * gameState.lastHitDirection.y
                );
                if (hitDist > 0) {
                    gameState.lastHitDirection.x /= hitDist;
                    gameState.lastHitDirection.y /= hitDist;
                }
                
                // 检查是否死亡
                if (gameState.player.health <= 0) {
                    console.log(`[碰撞] 玩家死亡！剩余生命: ${gameState.lives}`);
                    if (gameState.lives > 0) {
                        // 有生命值，触发复活
                        console.log('[碰撞] 触发复活动画');
                        triggerRevive();
                        // 死亡时不设置无敌帧，让复活系统处理
                    } else {
                        // 没有生命值，触发死亡动画
                        console.log('[碰撞] 触发死亡动画');
                        triggerDeathAnimation();
                    }
                }
                // 移除受伤后的无敌时间
                
                // 只处理一次碰撞，然后跳出循环
                break;
            }
        }
    }
}

// 更新UI
function updateUI() {
    document.getElementById('level').textContent = gameState.level;
    document.getElementById('exp').textContent = gameState.exp;
    
    const minutes = Math.floor(gameState.time / 60);
    const seconds = Math.floor(gameState.time % 60);
    document.getElementById('time').textContent = `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

// 暂停菜单按钮状态
const pauseMenuButtons = {
    resume: { x: 0, y: 0, width: 200, height: 50, text: '继续游戏', hovered: false },
    restart: { x: 0, y: 0, width: 200, height: 50, text: '重新开始', hovered: false },
    mainMenu: { x: 0, y: 0, width: 200, height: 50, text: '返回主菜单', hovered: false }
};

// 绘制暂停菜单
function drawPauseMenu() {
    // 半透明背景
    ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
    ctx.fillRect(0, 0, config.width, config.height);
    
    // 标题
    ctx.shadowBlur = 20;
    ctx.shadowColor = '#00ffff';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 48px Courier New';
    ctx.textAlign = 'center';
    ctx.fillText('游戏暂停', config.width / 2, 80);
    
    // 绘制按钮
    const centerX = config.width / 2;
    const buttonY = 350; // 移到下方避免与统计信息重叠
    const buttonSpacing = 70;
    
    // 更新按钮位置
    pauseMenuButtons.resume.x = centerX - pauseMenuButtons.resume.width / 2;
    pauseMenuButtons.resume.y = buttonY;
    
    pauseMenuButtons.restart.x = centerX - pauseMenuButtons.restart.width / 2;
    pauseMenuButtons.restart.y = buttonY + buttonSpacing;
    
    pauseMenuButtons.mainMenu.x = centerX - pauseMenuButtons.mainMenu.width / 2;
    pauseMenuButtons.mainMenu.y = buttonY + buttonSpacing * 2;
    
    // 绘制每个按钮
    Object.values(pauseMenuButtons).forEach(btn => {
        ctx.shadowBlur = btn.hovered ? 20 : 10;
        ctx.shadowColor = '#00ffff';
        
        // 按钮背景
        ctx.fillStyle = btn.hovered ? 'rgba(0, 255, 255, 0.3)' : 'rgba(0, 255, 255, 0.1)';
        ctx.fillRect(btn.x, btn.y, btn.width, btn.height);
        
        // 按钮边框
        ctx.strokeStyle = btn.hovered ? '#00ffff' : '#00ff88';
        ctx.lineWidth = 2;
        ctx.strokeRect(btn.x, btn.y, btn.width, btn.height);
        
        // 按钮文字
        ctx.fillStyle = btn.hovered ? '#ffffff' : '#00ff88';
        ctx.font = 'bold 20px Courier New';
        ctx.textAlign = 'center';
        ctx.fillText(btn.text, btn.x + btn.width / 2, btn.y + btn.height / 2 + 7);
    });
    
    ctx.shadowBlur = 0;
    
    // 左侧：游戏进度
    ctx.shadowBlur = 0;
    ctx.textAlign = 'left';
    const leftX = config.width / 2 - 300;
    let y = 200;
    
    ctx.font = 'bold 24px Courier New';
    ctx.fillStyle = '#00ffff';
    ctx.fillText('游戏进度', leftX, y);
    y += 40;
    
    ctx.font = '18px Courier New';
    ctx.fillStyle = '#ffffff';
    const minutes = Math.floor(gameState.time / 3600);
    const seconds = Math.floor((gameState.time % 3600) / 60);
    ctx.fillText(`存活时长: ${minutes}:${seconds.toString().padStart(2, '0')}`, leftX, y);
    y += 30;
    ctx.fillText(`当前波次: ${gameState.wave}`, leftX, y);
    y += 30;
    ctx.fillText(`经验值: ${gameState.exp}`, leftX, y);
    y += 30;
    ctx.fillText(`等级: ${gameState.level}`, leftX, y);
    y += 50;
    
    // 玩家状态
    ctx.font = 'bold 24px Courier New';
    ctx.fillStyle = '#00ffff';
    ctx.fillText('玩家状态', leftX, y);
    y += 40;
    
    ctx.font = '18px Courier New';
    ctx.fillStyle = '#ff3366';
    ctx.fillText(`生命: ${gameState.lives}/${gameState.maxLives}`, leftX, y);
    y += 30;
    ctx.fillStyle = '#00ff88';
    ctx.fillText(`血量: ${Math.max(0, gameState.player.health).toFixed(0)}/${gameState.player.maxHealth}`, leftX, y);
    
    // 右侧：战斗统计
    ctx.textAlign = 'left';
    const rightX = config.width / 2 + 50;
    y = 200;
    
    ctx.font = 'bold 24px Courier New';
    ctx.fillStyle = '#ffff00';
    ctx.fillText('战斗统计', rightX, y);
    y += 40;
    
    ctx.font = '18px Courier New';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`击杀数: ${gameState.stats.killCount}`, rightX, y);
    y += 30;
    ctx.fillText(`总伤害: ${gameState.stats.totalDamage.toFixed(0)}`, rightX, y);
    y += 30;
    ctx.fillText(`近战命中: ${gameState.stats.meleeHits}`, rightX, y);
    y += 30;
    ctx.fillText(`激光命中: ${gameState.stats.laserHits}`, rightX, y);
    y += 30;
    ctx.fillText(`暴击次数: ${gameState.stats.criticalHits}`, rightX, y);
    y += 50;
    
    // 玩家加成
    ctx.font = 'bold 24px Courier New';
    ctx.fillStyle = '#ffff00';
    ctx.fillText('当前加成', rightX, y);
    y += 40;
    
    ctx.font = '18px Courier New';
    ctx.fillStyle = '#ffffff';
    if (gameState.playerUpgrades.meleeRangeBonus > 0) {
        ctx.fillText(`攻击范围: +${gameState.playerUpgrades.meleeRangeBonus}`, rightX, y);
        y += 30;
    }
    if (gameState.playerUpgrades.moveSpeedBonus > 0) {
        ctx.fillText(`移动速度: +${(gameState.playerUpgrades.moveSpeedBonus * 100).toFixed(0)}%`, rightX, y);
        y += 30;
    }
    if (gameState.playerUpgrades.chargeSpeedBonus > 0) {
        ctx.fillText(`蓄力速度: +${(gameState.playerUpgrades.chargeSpeedBonus * 100).toFixed(0)}%`, rightX, y);
        y += 30;
    }
    if (gameState.playerUpgrades.criticalThreshold < 5) {
        ctx.fillText(`暴击阈值: ${gameState.playerUpgrades.criticalThreshold}连杀`, rightX, y);
        y += 30;
    }
    if (gameState.playerUpgrades.hasShield) {
        ctx.fillStyle = gameState.playerUpgrades.shieldActive ? '#00ff88' : '#666666';
        ctx.fillText(`护盾: ${gameState.playerUpgrades.shieldActive ? '激活' : '已使用'}`, rightX, y);
        y += 30;
    }
}

// 绘制暴击准备提示
function drawCriticalReadyIndicator() {
    const centerX = config.width / 2;
    const centerY = 100;
    
    ctx.save();
    
    // 脉动效果
    const pulse = Math.sin(Date.now() * 0.01) * 0.3 + 1;
    
    // 背景光晕 - 纯黄色
    const gradient = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, 100 * pulse);
    gradient.addColorStop(0, 'rgba(255, 255, 0, 0.3)');
    gradient.addColorStop(1, 'rgba(255, 255, 0, 0)');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(centerX, centerY, 100 * pulse, 0, Math.PI * 2);
    ctx.fill();
    
    // 文字 - 纯黄色
    ctx.textAlign = 'center';
    ctx.font = 'bold 36px Courier New';
    ctx.fillStyle = '#ffff00';
    ctx.shadowBlur = 30 * pulse;
    ctx.shadowColor = '#ffff00';
    ctx.fillText('暴击准备就绪！', centerX, centerY);
    
    ctx.font = '20px Courier New';
    ctx.fillStyle = '#ffffff';
    ctx.shadowBlur = 15;
    ctx.fillText('下次攻击触发暴击', centerX, centerY + 35);
    
    ctx.restore();
}

// 绘制暴击冲击波 - 三层纯色由深到浅
function drawCriticalShockwave() {
    if (!gameState.criticalShockwave || !gameState.criticalShockwave.active) return;
    
    const screenPos = worldToScreen(gameState.player.x, gameState.player.y);
    
    ctx.save();
    
    // 绘制三层纯黄色冲击波环（由深到浅）
    gameState.criticalShockwave.rings.forEach((ring, index) => {
        if (ring.radius > 0 && ring.alpha > 0) {
            // 主环
            ctx.globalAlpha = ring.alpha;
            ctx.strokeStyle = ring.color;
            ctx.lineWidth = ring.width;
            ctx.shadowBlur = 50 + index * 15;
            ctx.shadowColor = ring.color;
            
            ctx.beginPath();
            ctx.arc(screenPos.x, screenPos.y, ring.radius, 0, Math.PI * 2);
            ctx.stroke();
            
            // 内层光晕（增强发光效果）
            ctx.globalAlpha = ring.alpha * 0.4;
            ctx.lineWidth = ring.width * 1.5;
            ctx.shadowBlur = 70 + index * 20;
            ctx.beginPath();
            ctx.arc(screenPos.x, screenPos.y, ring.radius, 0, Math.PI * 2);
            ctx.stroke();
        }
    });
    
    ctx.restore();
}

// 游戏循环
let lastTime = 0;
let enemySpawnTimer = 0;
function gameLoop(timestamp) {
    // 死亡动画期间继续运行游戏循环以显示动画
    if (!gameState.running && !gameState.isDying) return;
    
    const deltaTime = timestamp - lastTime;
    lastTime = timestamp;
    
    // 清空画布
    ctx.fillStyle = '#1a1a1a';
    ctx.fillRect(0, 0, config.width, config.height);
    
    // 应用画面抖动和缩放
    ctx.save();
    
    // 复活镜头特写
    if (gameState.reviveZoom && gameState.reviveZoom !== 1) {
        const centerX = config.width / 2;
        const centerY = config.height / 2;
        ctx.translate(centerX, centerY);
        ctx.scale(gameState.reviveZoom, gameState.reviveZoom);
        ctx.translate(-centerX, -centerY);
    }
    // 暴击镜头特写
    else if (gameState.criticalZoom && gameState.criticalZoom !== 1) {
        const centerX = config.width / 2;
        const centerY = config.height / 2;
        ctx.translate(centerX, centerY);
        ctx.scale(gameState.criticalZoom, gameState.criticalZoom);
        ctx.translate(-centerX, -centerY);
    }
    
    if (gameState.screenShake > 0) {
        const intensity = gameState.screenShake / 20;
        const shakeX = (Math.random() - 0.5) * 12 * intensity;
        const shakeY = (Math.random() - 0.5) * 12 * intensity;
        ctx.translate(shakeX, shakeY);
        gameState.screenShake--;
    }
    
    // 绘制网格背景
    drawGrid();
    
    // 绘制背景粒子
    drawBackgroundParticles();
    
    // 更新摄像机
    updateCamera();
    
    // 暂停时只绘制，不更新
    if (gameState.paused) {
        // 暂停时重置镜头缩放，避免暂停菜单被缩放
        const savedReviveZoom = gameState.reviveZoom;
        const savedCriticalZoom = gameState.criticalZoom;
        gameState.reviveZoom = 1;
        gameState.criticalZoom = 1;
        
        // 重新应用正常的画布状态（无缩放）
        ctx.restore();
        ctx.save();
        
        // 绘制游戏画面
        gameState.particles.forEach(particle => particle.draw());
        gameState.enemies.forEach(enemy => enemy.draw());
        gameState.player.draw();
        
        // 绘制暂停菜单
        drawPauseMenu();
        
        // 恢复缩放值（继续游戏时使用）
        gameState.reviveZoom = savedReviveZoom;
        gameState.criticalZoom = savedCriticalZoom;
        
        requestAnimationFrame(gameLoop);
        return;
    }
    
    // 死亡时不再更新游戏，直接返回（战败菜单已显示）
    if (gameState.isDying) {
        requestAnimationFrame(gameLoop);
        return;
    }
    
    // 更新
    gameState.player.update(keys);
    
    // 应用移动端摇杆控制
    if (typeof applyJoystickToPlayer === 'function') {
        applyJoystickToPlayer();
    }
    
    // 更新移动端按钮可见性
    if (typeof updateMobileButtonVisibility === 'function') {
        updateMobileButtonVisibility();
    }
    
    // 更新蓄力
    updateCharging();
    
    // 更新暴击状态
    updateCriticalStrike();
    
    // 更新振刀镜头特写
    if (gameState.parryZoomDuration !== undefined && gameState.parryZoomDuration > 0) {
        gameState.parryZoomDuration--;
        
        // 前半段放大
        if (gameState.parryZoomDuration > 30) {
            if (gameState.criticalZoom !== undefined) {
                gameState.criticalZoom += (gameState.criticalZoomTarget - gameState.criticalZoom) * 0.15;
            }
        } else {
            // 后半段恢复
            if (gameState.criticalZoom !== undefined) {
                gameState.criticalZoom += (1 - gameState.criticalZoom) * 0.1;
            }
        }
        
        if (gameState.parryZoomDuration <= 0) {
            gameState.criticalZoom = 1;
        }
    }
    
    // 更新振刀慢放效果
    if (gameState.parrySlowDuration !== undefined && gameState.parrySlowDuration > 0) {
        gameState.parrySlowDuration--;
        if (gameState.parrySlowDuration <= 0) {
            gameState.timeScale = 1;
        }
    }
    
    // 更新波次系统
    updateWaveSystem();
    
    // 复活时和死亡时敌人不移动
    if (!gameState.isReviving && !gameState.isDying && !gameState.waveClearing && !gameState.waveResting) {
        gameState.enemies.forEach(enemy => enemy.update(gameState.player));
    }
    
    // 自动振刀（仅训练模式）
    if (gameState.trainingMode && gameState.autoParry && gameState.canControl) {
        for (const enemy of gameState.enemies) {
            // 冲刺阶段自动振刀
            if (enemy instanceof EliteDasher && enemy.state === 'dashing' && enemy.canBeParried) {
                const dist = Math.hypot(enemy.x - gameState.player.x, enemy.y - gameState.player.y);
                if (dist < 300) {
                    performParry();
                    break; // 一次只振刀一个
                }
            }
        }
    }
    
    // 更新敌人子弹
    for (let i = gameState.projectiles.length - 1; i >= 0; i--) {
        const proj = gameState.projectiles[i];
        proj.update();
        
        // 检测与玩家碰撞
        const dist = Math.hypot(proj.x - gameState.player.x, proj.y - gameState.player.y);
        if (dist < gameState.player.size + proj.size) {
            // 检查护盾
            if (gameState.playerUpgrades.shieldActive) {
                gameState.playerUpgrades.shieldActive = false;
                // 护盾破碎特效
                for (let k = 0; k < 20; k++) {
                    const angle = Math.random() * Math.PI * 2;
                    const speed = 3 + Math.random() * 5;
                    gameState.particles.push(new Particle(
                        gameState.player.x,
                        gameState.player.y,
                        '#00aaff',
                        angle,
                        speed
                    ));
                }
            } else {
                gameState.player.health -= applyDamageModifiers(proj.damage);
                
                // 播放玩家受击音效
                if (typeof playPlayerHitSound === 'function') {
                    playPlayerHitSound();
                }
                
                if (gameState.player.health <= 0 && gameState.lives > 0) {
                    triggerRevive();
                }
            }
            gameState.projectiles.splice(i, 1);
            continue;
        }
        
        // 移除超出边界的子弹
        if (proj.isOffScreen()) {
            gameState.projectiles.splice(i, 1);
        }
    }
    
    gameState.particles.forEach(particle => particle.update());
    
    // 更新背景粒子
    updateBackgroundParticles();
    
    // 更新经验球
    if (!gameState.shopOpen) {
        updateExpOrbs();
    }
    
    // 更新卫星
    if (gameState.playerUpgrades.satellites && gameState.playerUpgrades.satellites.length > 0) {
        gameState.playerUpgrades.satellites.forEach(satellite => {
            satellite.update(gameState.player);
        });
    }
    
    // 移除死亡粒子
    gameState.particles = gameState.particles.filter(p => {
        if (p.life !== undefined) {
            return p.life > 0;
        }
        return true;
    });
    
    // 生成敌人（动态调整生成间隔）
    // 复活时、清场时和休息时不生成敌人
    if (!gameState.isReviving && !gameState.waveClearing && !gameState.waveResting) {
        enemySpawnTimer++;
        const spawnInterval = getSpawnInterval();
        if (enemySpawnTimer >= spawnInterval) {
            spawnEnemy();
            enemySpawnTimer = 0;
        }
    }
    
    // 碰撞检测
    checkCollisions();
    
    // 更新复活动画
    if (gameState.isReviving) {
        updateRevive();
    }
    
    // 更新冲击波
    if (gameState.shockwaveActive) {
        updateShockwave();
    }
    
    // 绘制
    gameState.particles.forEach(particle => particle.draw());
    
    // 绘制经验球
    drawExpOrbs();
    
    // 绘制卫星
    if (gameState.playerUpgrades.satellites && gameState.playerUpgrades.satellites.length > 0) {
        gameState.playerUpgrades.satellites.forEach(satellite => {
            satellite.draw();
        });
    }
    
    // 绘制敌人子弹
    gameState.projectiles.forEach(proj => proj.draw());
    
    gameState.enemies.forEach(enemy => enemy.draw());
    
    // 绘制商店光球
    if (gameState.shopOrb) {
        gameState.shopOrb.draw();
    }
    
    // 绘制玩家或碎片
    if (gameState.player) {
        if (gameState.isReviving && gameState.player.shatterPieces.length > 0) {
            drawShatterPieces();
        } else if (!gameState.isDying) {
            // 死亡时不绘制玩家（已经显示战败菜单）
            gameState.player.draw();
        }
    }
    
    // 绘制冲击波
    if (gameState.shockwaveActive) {
        drawShockwave();
    }
    
    // 绘制子弹时间效果
    if (gameState.isReviving) {
        drawBulletTimeEffect();
    }
    
    // 绘制生命值UI
    drawLivesUI();
    
    // 绘制波次UI
    drawWaveUI();
    
    // 绘制波次清场特效
    drawWaveClearEffect();
    
    // 绘制商店
    drawShop();
    
    // 绘制暴击冲击波
    if (gameState.criticalShockwave && gameState.criticalShockwave.active) {
        drawCriticalShockwave();
    }
    
    // 绘制暴击准备提示
    if (gameState.criticalReady) {
        drawCriticalReadyIndicator();
    }
    
    // 更新游戏时间
    gameState.time += (1/60) * gameState.timeScale;
    
    // 升级系统（保留超出的经验）
    if (gameState.exp >= gameState.level * 100) {
        const expNeeded = gameState.level * 100;
        gameState.level++;
        gameState.exp -= expNeeded; // 保留超出的经验，而不是重置为0
    }
    
    // 更新UI
    updateUI();
    
    // 恢复画布状态（移除画面抖动）
    ctx.restore();
    
    // 游戏结束检测
    if (gameState.player.health <= 0 && gameState.lives <= 0) {
        if (gameState.running && !gameState.isDying) {
            triggerDeathAnimation();
        }
        return;
    }
    
    requestAnimationFrame(gameLoop);
}

// 锁定英文输入法
const inputLock = document.getElementById('inputLock');
inputLock.focus();
inputLock.setAttribute('ime-mode', 'disabled');
inputLock.style.imeMode = 'disabled';

// 保持焦点在隐藏输入框上，防止中文输入法激活
document.addEventListener('click', () => {
    inputLock.focus();
});

canvas.addEventListener('click', () => {
    inputLock.focus();
});

// 更新加载状态UI
function updateLoadingStatus() {
    const audioStatus = document.getElementById('audio-status');
    const musicStatus = document.getElementById('music-status');
    const gameStatus = document.getElementById('game-status');
    const loadingSpinner = document.querySelector('.loading-spinner');
    const loadingText = document.querySelector('.loading-text');
    const startButton = document.getElementById('start-button');
    
    if (loadingState.audioReady) {
        audioStatus.textContent = '✓ 音频系统已就绪';
        audioStatus.classList.add('loaded');
    }
    
    if (loadingState.musicScanned) {
        musicStatus.textContent = '✓ 音乐文件扫描完成';
        musicStatus.classList.add('loaded');
    }
    
    if (loadingState.gameReady) {
        gameStatus.textContent = '✓ 游戏资源已加载';
        gameStatus.classList.add('loaded');
    }
    
    // 检查是否全部加载完成
    if (loadingState.audioReady && loadingState.musicScanned && loadingState.gameReady) {
        loadingState.allReady = true;
        loadingSpinner.style.display = 'none';
        loadingText.textContent = '准备就绪！';
        loadingText.style.color = '#00ff88';
        startButton.style.display = 'inline-block';
        
        // 显示训练模式按钮
        const trainingButton = document.getElementById('training-button');
        trainingButton.style.display = 'inline-block';
        
        console.log('✓ 所有资源加载完成，显示开始按钮');
    }
}

// 开始游戏
function startGame() {
    console.log('开始游戏');
    const startMenu = document.getElementById('start-menu');
    startMenu.classList.add('hidden');
    
    // 等待动画完成后启动游戏
    setTimeout(() => {
        // 重置游戏状态
        gameState.running = true;
        gameState.lives = 3;
        gameState.isReviving = false;
        gameState.canControl = true;
        gameState.invincibleFrames = 0;
        gameState.trainingMode = false; // 正常模式
        gameState.trainingEnemy = null;
        
        // 重置波次系统
        gameState.wave = 1;
        gameState.waveTime = 60;
        gameState.waveTimer = 0;
        gameState.waveClearing = false;
        gameState.waveClearProgress = 0;
        
        // 重置玩家状态
        if (gameState.player) {
            gameState.player.health = gameState.player.maxHealth;
        }
        
        console.log('游戏状态已重置，玩家血量:', gameState.player.health);
        console.log('波次系统已初始化，第1波开始');
        
        // 启动音频
        if (typeof initAudioSystem === 'function') {
            initAudioSystem();
        }
        if (typeof playBackgroundMusic === 'function') {
            playBackgroundMusic();
        }
        
        // 开始游戏循环
        requestAnimationFrame(gameLoop);
        
        // 聚焦输入锁定
        const inputLock = document.getElementById('inputLock');
        inputLock.focus();
    }, 500);
}

// 卫星类
class Satellite {
    constructor(index, total) {
        this.index = index;
        this.total = total;
        this.angle = (Math.PI * 2 * index) / total;
        this.distance = 80; // 距离玩家的距离
        this.rotationSpeed = 0.02; // 旋转速度
        this.size = 12;
        this.color = '#ffff00';
        this.attackCooldown = 0;
        this.attackInterval = 60; // 1秒攻击一次
        this.attackRange = 200;
        this.damage = 0; // 将在update中计算
    }

    update(player) {
        // 更新角度（环绕玩家旋转）
        this.angle += this.rotationSpeed;
        
        // 计算位置
        this.x = player.x + Math.cos(this.angle) * this.distance;
        this.y = player.y + Math.sin(this.angle) * this.distance;
        
        // 更新伤害（50%玩家伤害）
        this.damage = player.meleeDamage * 0.5;
        
        // 攻击冷却
        if (this.attackCooldown > 0) {
            this.attackCooldown--;
        }
        
        // 寻找并攻击附近敌人
        if (this.attackCooldown === 0) {
            const nearestEnemy = this.findNearestEnemy();
            if (nearestEnemy) {
                this.attackEnemy(nearestEnemy);
                this.attackCooldown = this.attackInterval;
            }
        }
    }

    findNearestEnemy() {
        let nearest = null;
        let minDist = this.attackRange;
        
        for (const enemy of gameState.enemies) {
            const dist = Math.hypot(enemy.x - this.x, enemy.y - this.y);
            if (dist < minDist) {
                minDist = dist;
                nearest = enemy;
            }
        }
        
        return nearest;
    }

    attackEnemy(enemy) {
        // 造成伤害
        enemy.health -= applyAttackModifiers(this.damage);
        
        // 创建攻击特效
        const angle = Math.atan2(enemy.y - this.y, enemy.x - this.x);
        for (let i = 0; i < 8; i++) {
            const spreadAngle = angle + (Math.random() - 0.5) * 0.5;
            gameState.particles.push(new Particle(
                this.x,
                this.y,
                this.color,
                spreadAngle,
                3 + Math.random() * 3
            ));
        }
        
        // 播放击中音效
        if (typeof playHitSound === 'function') {
            playHitSound();
        }
        
        // 检查敌人是否死亡
        if (enemy.health <= 0) {
            // 掉落经验球
            dropExpOrb(enemy.x, enemy.y, 10);
            
            // 记录击杀
            gameState.stats.killCount++;
            gameState.killStreak++;
            
            // 吸血效果
            applyVampiricHealing();
            
            // 从数组中移除
            const index = gameState.enemies.indexOf(enemy);
            if (index > -1) {
                gameState.enemies.splice(index, 1);
            }
        }
    }

    draw() {
        const screenPos = worldToScreen(this.x, this.y);
        const pulse = Math.sin(Date.now() * 0.01) * 0.2 + 1;
        
        ctx.save();
        
        // 外层光晕
        const gradient = ctx.createRadialGradient(
            screenPos.x, screenPos.y, 0,
            screenPos.x, screenPos.y, this.size * 2 * pulse
        );
        gradient.addColorStop(0, 'rgba(255, 255, 0, 0.8)');
        gradient.addColorStop(0.5, 'rgba(255, 255, 0, 0.4)');
        gradient.addColorStop(1, 'rgba(255, 255, 0, 0)');
        
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(screenPos.x, screenPos.y, this.size * 2 * pulse, 0, Math.PI * 2);
        ctx.fill();
        
        // 核心
        ctx.fillStyle = this.color;
        ctx.shadowBlur = 20 * pulse;
        ctx.shadowColor = this.color;
        ctx.beginPath();
        ctx.arc(screenPos.x, screenPos.y, this.size, 0, Math.PI * 2);
        ctx.fill();
        
        // 连接线到玩家
        const playerScreenPos = worldToScreen(gameState.player.x, gameState.player.y);
        ctx.strokeStyle = `rgba(255, 255, 0, ${0.3 * pulse})`;
        ctx.lineWidth = 2;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.moveTo(playerScreenPos.x, playerScreenPos.y);
        ctx.lineTo(screenPos.x, screenPos.y);
        ctx.stroke();
        
        ctx.restore();
    }
}

// 初始化游戏
init();

// 标记游戏资源已加载
setTimeout(() => {
    loadingState.gameReady = true;
    updateLoadingStatus();
}, 500);

// 绑定开始按钮
document.getElementById('start-button').addEventListener('click', startGame);

// 训练模式相关函数
function openTrainingMenu() {
    console.log('打开训练模式菜单');
    const startMenu = document.getElementById('start-menu');
    const trainingMenu = document.getElementById('training-menu');
    
    startMenu.classList.add('hidden');
    trainingMenu.classList.remove('hidden');
}

function startTrainingMode(enemyType) {
    console.log('开始训练模式:', enemyType);
    
    // 设置训练模式
    gameState.trainingMode = true;
    gameState.trainingEnemy = enemyType;
    
    const trainingMenu = document.getElementById('training-menu');
    trainingMenu.classList.add('hidden');
    
    // 等待动画完成后启动游戏
    setTimeout(() => {
        // 重置游戏状态
        gameState.running = true;
        gameState.lives = 999; // 训练模式无限生命
        gameState.isReviving = false;
        gameState.canControl = true;
        gameState.invincibleFrames = 0;
        
        // 重置波次系统（训练模式固定在第1波）
        gameState.wave = 1;
        gameState.waveTime = 999999; // 无限时间
        gameState.waveTimer = 0;
        gameState.waveClearing = false;
        gameState.waveClearProgress = 0;
        gameState.waveResting = false;
        
        // 重置玩家状态
        if (gameState.player) {
            gameState.player.health = gameState.player.maxHealth;
        }
        
        console.log('训练模式已启动，敌人类型:', enemyType);
        
        // 启动音频
        if (typeof initAudioSystem === 'function') {
            initAudioSystem();
        }
        if (typeof playBackgroundMusic === 'function') {
            playBackgroundMusic();
        }
        
        // 开始游戏循环
        requestAnimationFrame(gameLoop);
        
        // 聚焦输入锁定
        const inputLock = document.getElementById('inputLock');
        inputLock.focus();
    }, 500);
}

function backToMainMenu() {
    console.log('返回主菜单');
    const trainingMenu = document.getElementById('training-menu');
    const startMenu = document.getElementById('start-menu');
    
    trainingMenu.classList.add('hidden');
    startMenu.classList.remove('hidden');
}

// 绑定训练模式按钮
document.getElementById('training-button').addEventListener('click', openTrainingMenu);
document.getElementById('back-to-menu').addEventListener('click', backToMainMenu);

// 绑定训练选项按钮
document.querySelectorAll('.training-option-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        const enemyType = btn.getAttribute('data-enemy');
        startTrainingMode(enemyType);
    });
});


// ========================================
// 商店系统
// ========================================

// 生成商店物品
function generateShopItems() {
    const items = [];
    let availableItems = Object.keys(shopItemTemplates);
    
    // 计算当前蓄力时间（秒）
    const baseChargeTime = 2; // 基础蓄力时间2秒
    const chargeSpeedBonus = gameState.playerUpgrades.chargeSpeedBonus || 0;
    const currentChargeTime = baseChargeTime / (1 + chargeSpeedBonus);
    
    // 如果蓄力时间 <= 1秒，移除"蓄力速度提升"物品
    if (currentChargeTime <= 1) {
        availableItems = availableItems.filter(key => key !== 'chargeSpeed');
        console.log('[商店] 蓄力时间已达最小值（1秒），移除"蓄力速度提升"');
    }
    
    // 如果卫星数量已达上限，移除"攻击卫星"物品
    if (gameState.playerUpgrades.satellites && gameState.playerUpgrades.satellites.length >= 5) {
        availableItems = availableItems.filter(key => key !== 'attackSatellite');
        console.log('[商店] 卫星数量已达上限（5个），移除"攻击卫星"');
    }
    
    const selectedKeys = [];
    
    // 随机选择5个不重复的物品
    while (selectedKeys.length < 5 && selectedKeys.length < availableItems.length) {
        const randomKey = availableItems[Math.floor(Math.random() * availableItems.length)];
        if (!selectedKeys.includes(randomKey)) {
            selectedKeys.push(randomKey);
        }
    }
    
    // 生成物品实例
    selectedKeys.forEach(key => {
        const template = shopItemTemplates[key];
        const priceMultiplier = 1 + (gameState.wave - 1) * 0.2; // 波次越高价格越贵
        items.push({
            key: key,
            name: template.name,
            description: template.description,
            price: Math.floor(template.basePrice * priceMultiplier),
            rarity: template.rarity,
            effect: template.effect
        });
    });
    
    return items;
}

// 打开商店
function openShop() {
    console.log('[商店] 打开商店');
    gameState.shopOpen = true;
    gameState.shopItems = generateShopItems();
    gameState.shopRefreshCount = 0;
    gameState.shopRefreshCost = 0; // 第一次刷新免费
}

// 关闭商店
function closeShop() {
    console.log('[商店] 关闭商店');
    gameState.shopOpen = false;
    gameState.shopItems = [];
    // 不再自动开始下一波，需要按R
}

// 刷新商店
function refreshShop() {
    if (gameState.exp < gameState.shopRefreshCost) {
        console.log('[商店] 经验不足，无法刷新');
        return;
    }
    
    gameState.exp -= gameState.shopRefreshCost;
    gameState.shopItems = generateShopItems();
    gameState.shopRefreshCount++;
    
    // 第一次免费，之后每次20经验
    gameState.shopRefreshCost = gameState.shopRefreshCount === 0 ? 0 : 20;
    
    console.log(`[商店] 刷新商店，花费 ${gameState.shopRefreshCost} 经验`);
}

// 购买商店物品
function buyShopItem(index) {
    if (index < 0 || index >= gameState.shopItems.length) return;
    
    const item = gameState.shopItems[index];
    
    if (gameState.exp < item.price) {
        console.log(`[商店] 经验不足，无法购买 ${item.name}`);
        return;
    }
    
    // 扣除经验
    gameState.exp -= item.price;
    
    // 应用效果
    item.effect();
    
    // 从商店移除该物品
    gameState.shopItems.splice(index, 1);
    
    console.log(`[商店] 购买 ${item.name}，花费 ${item.price} 经验`);
}

// 绘制商店UI
function drawShop() {
    if (!gameState.shopOpen) return;
    
    ctx.save();
    
    // 半透明背景
    ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
    ctx.fillRect(0, 0, config.width, config.height);
    
    // 标题
    ctx.font = 'bold 48px Courier New';
    ctx.fillStyle = '#00ffff';
    ctx.shadowBlur = 30;
    ctx.shadowColor = '#00ffff';
    ctx.textAlign = 'center';
    ctx.fillText('商店', config.width / 2, 80);
    
    // 经验显示
    ctx.font = 'bold 24px Courier New';
    ctx.fillStyle = '#00ff88';
    ctx.shadowBlur = 15;
    ctx.fillText(`经验: ${gameState.exp}`, config.width / 2, 120);
    
    // 商品列表
    const startY = 180;
    const itemHeight = 100;
    const itemWidth = 500;
    const startX = (config.width - itemWidth) / 2;
    
    gameState.shopItems.forEach((item, index) => {
        const y = startY + index * itemHeight;
        
        // 稀有度颜色
        let rarityColor = '#ffffff';
        switch(item.rarity) {
            case 'common': rarityColor = '#aaaaaa'; break;
            case 'uncommon': rarityColor = '#00ff88'; break;
            case 'rare': rarityColor = '#00aaff'; break;
            case 'epic': rarityColor = '#aa00ff'; break;
            case 'legendary': rarityColor = '#ffaa00'; break;
        }
        
        // 物品框
        ctx.strokeStyle = rarityColor;
        ctx.lineWidth = 3;
        ctx.shadowBlur = 15;
        ctx.shadowColor = rarityColor;
        ctx.strokeRect(startX, y, itemWidth, itemHeight - 10);
        
        // 物品信息
        ctx.textAlign = 'left';
        ctx.font = 'bold 20px Courier New';
        ctx.fillStyle = rarityColor;
        ctx.shadowBlur = 10;
        ctx.fillText(`[${index + 1}] ${item.name}`, startX + 15, y + 30);
        
        ctx.font = '16px Courier New';
        ctx.fillStyle = '#cccccc';
        ctx.shadowBlur = 5;
        ctx.fillText(item.description, startX + 15, y + 55);
        
        // 价格
        const canAfford = gameState.exp >= item.price;
        ctx.font = 'bold 18px Courier New';
        ctx.fillStyle = canAfford ? '#00ff88' : '#ff3366';
        ctx.shadowBlur = 10;
        ctx.textAlign = 'right';
        ctx.fillText(`${item.price} 经验`, startX + itemWidth - 15, y + 75);
    });
    
    // 提示信息
    const tipsY = startY + gameState.shopItems.length * itemHeight + 30;
    ctx.textAlign = 'center';
    ctx.font = '18px Courier New';
    ctx.fillStyle = '#888888';
    ctx.shadowBlur = 5;
    ctx.fillText('按 1-5 购买物品', config.width / 2, tipsY);
    ctx.fillText(`按 F 刷新商店 (${gameState.shopRefreshCost} 经验)`, config.width / 2, tipsY + 25);
    ctx.fillText('按 ESC 关闭商店', config.width / 2, tipsY + 50);
    ctx.fillText('按 R 开始下一波', config.width / 2, tipsY + 75);
    
    ctx.restore();
}

// 掉落经验球
function dropExpOrb(x, y, value = 10) {
    gameState.expOrbs.push(new ExpOrb(x, y, value));
}

// 更新经验球
function updateExpOrbs() {
    for (let i = gameState.expOrbs.length - 1; i >= 0; i--) {
        const orb = gameState.expOrbs[i];
        const picked = orb.update(gameState.player);
        
        if (picked) {
            gameState.exp += orb.value;
            gameState.stats.expCollected += orb.value;
            gameState.expOrbs.splice(i, 1);
            
            // 播放经验收集音效
            if (typeof playExpSound === 'function') {
                playExpSound();
            }
        }
    }
}

// 绘制经验球
function drawExpOrbs() {
    gameState.expOrbs.forEach(orb => orb.draw());
}


// 排行榜系统
const leaderboard = {
    scores: [],
    maxEntries: 10,
    
    load() {
        const saved = localStorage.getItem('breakpoint_leaderboard');
        if (saved) {
            this.scores = JSON.parse(saved);
        }
    },
    
    save() {
        localStorage.setItem('breakpoint_leaderboard', JSON.stringify(this.scores));
    },
    
    addScore(name, wave, time, kills, damage) {
        const score = {
            name: name || '匿名玩家',
            wave: wave,
            time: time,
            kills: kills,
            damage: damage,
            score: wave * 1000 + kills * 10 + Math.floor(time / 60), // 综合分数
            date: new Date().toLocaleDateString()
        };
        
        this.scores.push(score);
        this.scores.sort((a, b) => b.score - a.score);
        
        if (this.scores.length > this.maxEntries) {
            this.scores = this.scores.slice(0, this.maxEntries);
        }
        
        this.save();
        return this.scores.indexOf(score);
    },
    
    getScores() {
        return this.scores;
    }
};

// 显示死亡界面
function showDeathScreen() {
    const deathScreen = document.getElementById('death-screen');
    const minutes = Math.floor(gameState.time / 3600);
    const seconds = Math.floor((gameState.time % 3600) / 60);
    
    // 更新统计数据
    document.getElementById('death-time').textContent = `${minutes}:${seconds.toString().padStart(2, '0')}`;
    document.getElementById('death-wave').textContent = gameState.wave;
    document.getElementById('death-kills').textContent = gameState.stats.killCount;
    document.getElementById('death-damage').textContent = gameState.stats.totalDamage.toFixed(0);
    
    // 显示排行榜
    updateLeaderboardDisplay();
    
    // 显示界面
    deathScreen.style.display = 'flex';
    
    // 清空输入框
    document.getElementById('player-name').value = '';
}

// 更新排行榜显示
function updateLeaderboardDisplay() {
    const listElement = document.getElementById('leaderboard-list');
    const scores = leaderboard.getScores();
    
    if (scores.length === 0) {
        listElement.innerHTML = '<p style="color: #666; text-align: center; padding: 20px;">暂无记录</p>';
        return;
    }
    
    listElement.innerHTML = scores.map((entry, index) => {
        const minutes = Math.floor(entry.time / 3600);
        const seconds = Math.floor((entry.time % 3600) / 60);
        return `
            <div class="leaderboard-entry">
                <span class="entry-rank">#${index + 1}</span>
                <span class="entry-name">${entry.name}</span>
                <span class="entry-score">波次${entry.wave} | ${minutes}:${seconds.toString().padStart(2, '0')} | ${entry.kills}击杀</span>
            </div>
        `;
    }).join('');
}

// 提交成绩
function submitScore() {
    const nameInput = document.getElementById('player-name');
    const name = nameInput.value.trim() || '匿名玩家';
    
    const rank = leaderboard.addScore(
        name,
        gameState.wave,
        gameState.time,
        gameState.stats.killCount,
        gameState.stats.totalDamage
    );
    
    // 更新显示
    updateLeaderboardDisplay();
    
    // 高亮新记录
    if (rank >= 0) {
        const entries = document.querySelectorAll('.leaderboard-entry');
        if (entries[rank]) {
            entries[rank].classList.add('highlight');
        }
    }
    
    // 禁用提交按钮
    document.getElementById('submit-score').disabled = true;
    document.getElementById('submit-score').textContent = '已提交';
    nameInput.disabled = true;
}

// 重新开始游戏
function restartGame() {
    // 隐藏死亡界面
    document.getElementById('death-screen').style.display = 'none';
    
    // 重置游戏状态
    gameState.running = true;
    gameState.paused = false;
    gameState.time = 0;
    gameState.wave = 1;
    gameState.waveTimer = 0;
    gameState.exp = 0;
    gameState.level = 1;
    gameState.lives = 3;
    gameState.enemies = [];
    gameState.particles = [];
    gameState.expOrbs = [];
    gameState.projectiles = [];
    gameState.killStreak = 0;
    gameState.criticalReady = false;
    gameState.shopOpen = false;
    gameState.waveResting = false;
    
    // 重置死亡状态
    gameState.isDying = false;
    
    // 重置统计数据
    gameState.stats = {
        killCount: 0,
        totalDamage: 0,
        meleeHits: 0,
        laserHits: 0,
        criticalHits: 0,
        damageTaken: 0,
        expCollected: 0,
        itemsPurchased: 0
    };
    
    // 重置玩家升级
    gameState.playerUpgrades = {
        meleeRangeBonus: 0,
        criticalThreshold: 5,
        moveSpeedBonus: 0,
        chargeSpeedBonus: 0,
        hasShield: false,
        shieldActive: false,
        satellites: [] // 清空卫星
    };
    
    // 重新初始化
    init();
    
    // 重新启用提交按钮
    document.getElementById('submit-score').disabled = false;
    document.getElementById('submit-score').textContent = '提交成绩';
    document.getElementById('player-name').disabled = false;
}

// 返回主菜单
function returnToMainMenu() {
    // 隐藏死亡界面
    document.getElementById('death-screen').style.display = 'none';
    
    // 显示开始菜单
    document.getElementById('start-menu').style.display = 'flex';
    document.getElementById('start-menu').classList.remove('hidden');
    
    // 重置游戏状态
    gameState.running = false;
    gameState.paused = false;
    
    // 重置死亡状态
    gameState.isDying = false;
    
    // 暂停音乐
    if (typeof pauseBackgroundMusic === 'function') {
        pauseBackgroundMusic();
    }
    
    // 重新启用提交按钮
    document.getElementById('submit-score').disabled = false;
    document.getElementById('submit-score').textContent = '提交成绩';
    document.getElementById('player-name').disabled = false;
}

// 初始化死亡界面事件
document.getElementById('submit-score').addEventListener('click', submitScore);
document.getElementById('restart-button').addEventListener('click', restartGame);
document.getElementById('main-menu-button').addEventListener('click', returnToMainMenu);

// 回车提交成绩
document.getElementById('player-name').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        submitScore();
    }
});

// 加载排行榜
leaderboard.load();


// 应用伤害修正（献祭契约等）
function applyDamageModifiers(baseDamage) {
    let damage = baseDamage;
    
    // 检查献祭契约负面效果
    const sacrificialPact = gameState.delayedEffects.find(e => e.name === '献祭契约（负面）' && e.isNegative);
    if (sacrificialPact) {
        damage *= sacrificialPact.damageMultiplier;
    }
    
    return damage;
}

// 应用攻击伤害修正（狂暴模式等）
function applyAttackModifiers(baseDamage) {
    let damage = baseDamage;
    
    // 狂暴模式：血量低于30%时伤害翻倍
    if (gameState.playerUpgrades.berserkerMode) {
        if (gameState.player.health / gameState.player.maxHealth < 0.3) {
            damage *= 2;
        }
    }
    
    return damage;
}

// 吸血效果
function applyVampiricHealing() {
    if (gameState.playerUpgrades.vampiric) {
        gameState.player.health = Math.min(
            gameState.player.maxHealth,
            gameState.player.health + 5
        );
    }
}
