// 高级游戏功能 - 复活系统、子弹时间、冲击波

// 复活系统
function triggerRevive() {
    // 防止重复触发
    if (gameState.isReviving) {
        console.log('已在复活中，忽略重复触发');
        return;
    }
    
    // 检查是否还有生命值
    if (gameState.lives <= 0) {
        console.log('没有生命值了，游戏结束');
        gameState.running = false;
        return;
    }
    
    console.log(`触发复活，当前生命: ${gameState.lives}, 当前血量: ${gameState.player.health}`);
    
    gameState.isReviving = true;
    gameState.reviveProgress = 0;
    gameState.timeScale = 0;
    gameState.canControl = false;
    gameState.invincibleFrames = 0;
    
    // 初始化镜头缩放
    gameState.reviveZoom = 1;
    
    // 播放玻璃碎裂音效
    if (typeof playGlassBreakSound === 'function') {
        playGlassBreakSound();
    }
    
    // 触发镜头晃动
    gameState.deathShake = 30;
    
    createPlayerShatter();
}

// 创建玩家碎片效果（方向性爆炸）
function createPlayerShatter() {
    const player = gameState.player;
    const pieces = [];
    
    // 获取被击中的方向（反方向飞出）
    const hitAngle = Math.atan2(gameState.lastHitDirection.y, gameState.lastHitDirection.x);
    const flyAngle = hitAngle + Math.PI;
    
    // 创建8个碎片（减少密度，优化性能）
    for (let i = 0; i < 8; i++) {
        const spreadAngle = flyAngle + (Math.random() - 0.5) * (Math.PI / 1.5);
        const speed = 8 + Math.random() * 6;
        
        pieces.push({
            x: player.x,
            y: player.y,
            vx: Math.cos(spreadAngle) * speed,
            vy: Math.sin(spreadAngle) * speed,
            rotation: Math.random() * Math.PI * 2,
            rotationSpeed: (Math.random() - 0.5) * 0.3,
            size: player.size / 3,
            alpha: 1,
            glowIntensity: 25,
            trailPositions: []
        });
    }
    
    gameState.player.shatterPieces = pieces;
}

// 更新复活动画（8秒）
function updateRevive() {
    if (!gameState.isReviving) return;
    
    gameState.reviveProgress += 1/480;
    const progress = gameState.reviveProgress;
    const player = gameState.player;
    
    // 镜头特写动画
    if (progress < 0.2) {
        // 前1.6秒：快速放大到2倍
        gameState.reviveZoom += (2 - gameState.reviveZoom) * 0.15;
    } else if (progress < 0.7) {
        // 中间4秒：保持放大
        gameState.reviveZoom += (2 - gameState.reviveZoom) * 0.05;
    } else {
        // 最后2.4秒：逐渐恢复正常
        gameState.reviveZoom += (1 - gameState.reviveZoom) * 0.08;
    }
    
    if (progress < 0.35) {
        // 碎片飞出阶段（0-2.8秒）
        const slowdownFactor = 1 - (progress / 0.35) * 0.95;
        
        player.shatterPieces.forEach(piece => {
            piece.trailPositions.push({x: piece.x, y: piece.y});
            if (piece.trailPositions.length > 15) piece.trailPositions.shift();
            
            piece.x += piece.vx * slowdownFactor;
            piece.y += piece.vy * slowdownFactor;
            piece.rotation += piece.rotationSpeed * slowdownFactor;
            piece.glowIntensity = 25 + Math.sin(Date.now() * 0.01) * 15;
        });
    } else if (progress < 0.45) {
        // 静止阶段（2.8-3.6秒）
        player.shatterPieces.forEach(piece => {
            piece.trailPositions.push({x: piece.x, y: piece.y});
            if (piece.trailPositions.length > 20) piece.trailPositions.shift();
            
            piece.x += (Math.random() - 0.5) * 0.2;
            piece.y += (Math.random() - 0.5) * 0.2;
            piece.rotation += piece.rotationSpeed * 0.1;
            piece.glowIntensity = 35 + Math.sin(Date.now() * 0.015) * 20;
        });
    } else if (progress < 0.7) {
        // 时间倒流聚合（3.6-5.6秒）
        const gatherProgress = (progress - 0.45) / 0.25;
        player.shatterPieces.forEach(piece => {
            piece.trailPositions.push({x: piece.x, y: piece.y});
            if (piece.trailPositions.length > 20) piece.trailPositions.shift();
            
            const dx = player.x - piece.x;
            const dy = player.y - piece.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            
            if (dist > 1) {
                const pullSpeed = 0.08 + gatherProgress * 0.15;
                piece.x += dx * pullSpeed;
                piece.y += dy * pullSpeed;
            }
            
            piece.rotation -= piece.rotationSpeed * 2;
            piece.glowIntensity = 40 + Math.sin(Date.now() * 0.02) * 25;
        });
    } else if (progress < 0.85) {
        // 能量聚集（5.6-6.8秒）
        player.shatterPieces.forEach(piece => {
            const dx = player.x - piece.x;
            const dy = player.y - piece.y;
            piece.x += dx * 0.35;
            piece.y += dy * 0.35;
            piece.glowIntensity = 60 + Math.sin(Date.now() * 0.03) * 40;
        });
        
        if (Math.random() < 0.4) {
            const angle = Math.random() * Math.PI * 2;
            const dist = 150 + Math.random() * 250;
            gameState.particles.push(new Particle(
                player.x + Math.cos(angle) * dist,
                player.y + Math.sin(angle) * dist,
                `hsl(${Math.random() * 360}, 100%, 70%)`,
                angle + Math.PI,
                6 + Math.random() * 4
            ));
        }
    } else {
        // 爆发阶段（6.8-8秒）
        if (!gameState.shockwaveTriggered) {
            triggerShockwave();
            gameState.shockwaveTriggered = true;
        }
    }
    
    if (progress >= 1) {
        console.log('复活完成，重置状态');
        gameState.isReviving = false;
        gameState.timeScale = 1;
        gameState.canControl = true;
        gameState.lives--;
        player.health = player.maxHealth;
        player.shatterPieces = [];
        gameState.shockwaveTriggered = false;
        gameState.reviveZoom = 1;
        
        // 复活后给予5秒无敌时间
        gameState.invincibleFrames = 300;
        
        console.log(`复活后状态: 血量=${player.health}, 生命=${gameState.lives}, 无敌帧=${gameState.invincibleFrames} (5秒)`);
    }
}

// 绘制碎片
function drawShatterPieces() {
    if (!gameState.player.shatterPieces || gameState.player.shatterPieces.length === 0) return;
    
    gameState.player.shatterPieces.forEach(piece => {
        // 拖尾
        for (let i = 0; i < piece.trailPositions.length; i++) {
            const trailPos = piece.trailPositions[i];
            const screenPos = worldToScreen(trailPos.x, trailPos.y);
            const alpha = (i / piece.trailPositions.length) * 0.6;
            
            ctx.globalAlpha = alpha;
            ctx.fillStyle = '#ffffff';
            ctx.shadowBlur = 25;
            ctx.shadowColor = '#00ffff';
            ctx.beginPath();
            ctx.arc(screenPos.x, screenPos.y, piece.size * 0.4, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = 1;
        
        // 碎片主体
        const screenPos = worldToScreen(piece.x, piece.y);
        
        ctx.save();
        ctx.translate(screenPos.x, screenPos.y);
        ctx.rotate(piece.rotation);
        
        // 多层发光
        const colors = ['#00ffff', '#ff00ff', '#ffff00', '#00ff88'];
        for (let i = 0; i < 4; i++) {
            ctx.globalAlpha = 0.4 - i * 0.1;
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 3 - i * 0.5;
            ctx.shadowBlur = piece.glowIntensity + i * 15;
            ctx.shadowColor = colors[i];
            
            ctx.beginPath();
            ctx.moveTo(piece.size, 0);
            ctx.lineTo(-piece.size * 0.5, -piece.size * 0.7);
            ctx.lineTo(-piece.size * 0.5, piece.size * 0.7);
            ctx.closePath();
            ctx.stroke();
        }
        
        ctx.globalAlpha = 1;
        ctx.restore();
    });
}

// 触发冲击波
function triggerShockwave() {
    gameState.shockwaveRadius = 0;
    gameState.shockwaveActive = true;
    
    // 减少粒子层数和密度，优化性能
    for (let layer = 0; layer < 3; layer++) {
        for (let i = 0; i < 50; i++) {
            const angle = (Math.PI * 2 * i) / 50;
            gameState.shockwaveParticles.push({
                x: gameState.player.x,
                y: gameState.player.y,
                angle: angle,
                speed: 14 + layer * 4,
                life: 50 + layer * 15,
                maxLife: 50 + layer * 15,
                size: 4 + layer,
                color: `hsl(${(i * 7.2 + layer * 30) % 360}, 100%, ${60 + layer * 10}%)`,
                layer: layer
            });
        }
    }
    
    // 减少爆炸粒子数量
    for (let i = 0; i < 80; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 6 + Math.random() * 12;
        gameState.particles.push(new Particle(
            gameState.player.x,
            gameState.player.y,
            `hsl(${Math.random() * 360}, 100%, 70%)`,
            angle,
            speed
        ));
    }
}

// 更新冲击波
function updateShockwave() {
    if (!gameState.shockwaveActive) return;
    
    gameState.shockwaveRadius += 18;
    
    for (let i = gameState.shockwaveParticles.length - 1; i >= 0; i--) {
        const particle = gameState.shockwaveParticles[i];
        particle.x += Math.cos(particle.angle) * particle.speed;
        particle.y += Math.sin(particle.angle) * particle.speed;
        particle.life--;
        
        if (particle.life <= 0) {
            gameState.shockwaveParticles.splice(i, 1);
        }
    }
    
    // 清除敌人并播放爆炸音效
    let killedThisFrame = 0;
    for (let i = gameState.enemies.length - 1; i >= 0; i--) {
        const enemy = gameState.enemies[i];
        const dist = Math.hypot(enemy.x - gameState.player.x, enemy.y - gameState.player.y);
        
        if (dist < gameState.shockwaveRadius && dist > gameState.shockwaveRadius - 100) {
            const particleCount = 30;
            for (let k = 0; k < particleCount; k++) {
                const angle = (Math.PI * 2 * k) / particleCount;
                const speed = 5 + Math.random() * 6;
                gameState.particles.push(new Particle(enemy.x, enemy.y, enemy.color, angle, speed));
            }
            
            for (let k = 0; k < 15; k++) {
                gameState.particles.push(new Particle(
                    enemy.x, enemy.y,
                    `hsl(${Math.random() * 360}, 100%, 70%)`,
                    Math.random() * Math.PI * 2,
                    3 + Math.random() * 5
                ));
            }
            
            gameState.enemies.splice(i, 1);
            killedThisFrame++;
        }
    }
    
    // 每击杀一定数量敌人播放一次爆炸音效
    if (killedThisFrame > 0 && typeof playGlassBreakSound === 'function') {
        // 根据击杀数量调整音量
        const volume = Math.min(0.8, 0.3 + killedThisFrame * 0.05);
        playGlassBreakSound(volume);
    }
    
    if (gameState.shockwaveRadius > 1200) {
        gameState.shockwaveActive = false;
        gameState.shockwaveParticles = [];
    }
}

// 绘制冲击波
function drawShockwave() {
    if (!gameState.shockwaveActive) return;
    
    const screenPos = worldToScreen(gameState.player.x, gameState.player.y);
    
    for (let i = 0; i < 6; i++) {
        const radius = gameState.shockwaveRadius - i * 35;
        if (radius > 0) {
            const alpha = 0.7 - i * 0.1;
            const hue = (Date.now() * 0.15 + i * 40) % 360;
            
            ctx.strokeStyle = `hsla(${hue}, 100%, 65%, ${alpha})`;
            ctx.lineWidth = 10 - i;
            ctx.shadowBlur = 35 + i * 8;
            ctx.shadowColor = `hsl(${hue}, 100%, 65%)`;
            ctx.beginPath();
            ctx.arc(screenPos.x, screenPos.y, radius, 0, Math.PI * 2);
            ctx.stroke();
        }
    }
    
    gameState.shockwaveParticles.forEach(particle => {
        const particleScreenPos = worldToScreen(particle.x, particle.y);
        const alpha = particle.life / particle.maxLife;
        
        ctx.globalAlpha = alpha;
        ctx.fillStyle = particle.color;
        ctx.shadowBlur = 25 + particle.layer * 8;
        ctx.shadowColor = particle.color;
        ctx.beginPath();
        ctx.arc(particleScreenPos.x, particleScreenPos.y, particle.size, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.globalAlpha = alpha * 0.4;
        ctx.beginPath();
        ctx.arc(
            particleScreenPos.x - Math.cos(particle.angle) * 12,
            particleScreenPos.y - Math.sin(particle.angle) * 12,
            particle.size * 0.6, 0, Math.PI * 2
        );
        ctx.fill();
    });
    
    ctx.globalAlpha = 1;
    
    const pulseSize = 60 + Math.sin(Date.now() * 0.025) * 25;
    const gradient = ctx.createRadialGradient(
        screenPos.x, screenPos.y, 0,
        screenPos.x, screenPos.y, pulseSize
    );
    gradient.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
    gradient.addColorStop(0.5, `hsla(${Date.now() * 0.25 % 360}, 100%, 75%, 0.5)`);
    gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
    
    ctx.fillStyle = gradient;
    ctx.shadowBlur = 60;
    ctx.shadowColor = '#ffffff';
    ctx.beginPath();
    ctx.arc(screenPos.x, screenPos.y, pulseSize, 0, Math.PI * 2);
    ctx.fill();
}

// 绘制生命值UI
function drawLivesUI() {
    const heartSize = 30;
    const spacing = 40;
    const startX = config.width - (gameState.maxLives * spacing) - 20;
    const startY = 20;
    
    for (let i = 0; i < gameState.maxLives; i++) {
        const x = startX + i * spacing;
        const y = startY;
        
        ctx.save();
        ctx.translate(x, y);
        
        if (i < gameState.lives) {
            ctx.fillStyle = '#ff3366';
            ctx.shadowBlur = 15;
            ctx.shadowColor = '#ff3366';
        } else {
            ctx.fillStyle = 'rgba(255, 51, 102, 0.2)';
            ctx.shadowBlur = 0;
        }
        
        ctx.beginPath();
        ctx.moveTo(0, -heartSize/3);
        ctx.lineTo(heartSize/3, 0);
        ctx.lineTo(0, heartSize/3);
        ctx.lineTo(-heartSize/3, 0);
        ctx.closePath();
        ctx.fill();
        
        ctx.restore();
    }
}

// 绘制子弹时间效果
function drawBulletTimeEffect() {
    if (!gameState.isReviving) return;
    
    const gradient = ctx.createRadialGradient(
        config.width / 2, config.height / 2, config.width * 0.3,
        config.width / 2, config.height / 2, config.width * 0.7
    );
    gradient.addColorStop(0, 'rgba(0, 255, 255, 0)');
    gradient.addColorStop(1, `rgba(0, 255, 255, ${0.15 + Math.sin(Date.now() * 0.008) * 0.08})`);
    
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, config.width, config.height);
}

// 死亡动画系统（简化版）
function triggerDeathAnimation() {
    if (gameState.isDying) {
        console.log('已在死亡动画中，忽略重复触发');
        return;
    }
    
    console.log('[死亡] 玩家死亡，显示战败菜单');
    
    gameState.isDying = true;
    gameState.running = false;
    
    // 播放玻璃碎裂音效
    if (typeof playGlassBreakSound === 'function') {
        playGlassBreakSound();
    }
    
    // 创建简单的死亡粒子效果
    createSimpleDeathEffect();
    
    // 直接显示战败菜单（不延迟）
    showDeathScreen();
}

// 创建简单的死亡粒子效果
function createSimpleDeathEffect() {
    const player = gameState.player;
    
    // 创建爆炸粒子
    for (let i = 0; i < 30; i++) {
        const angle = (Math.PI * 2 * i) / 30;
        const speed = 3 + Math.random() * 4;
        
        gameState.particles.push({
            x: player.x,
            y: player.y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            life: 60,
            maxLife: 60,
            size: 3 + Math.random() * 3,
            color: ['#00ffff', '#ff00ff', '#ffff00', '#00ff88'][Math.floor(Math.random() * 4)],
            alpha: 1,
            draw: function() {
                const screenPos = worldToScreen(this.x, this.y);
                ctx.globalAlpha = this.alpha;
                ctx.fillStyle = this.color;
                ctx.shadowBlur = 15;
                ctx.shadowColor = this.color;
                ctx.beginPath();
                ctx.arc(screenPos.x, screenPos.y, this.size, 0, Math.PI * 2);
                ctx.fill();
                ctx.globalAlpha = 1;
                ctx.shadowBlur = 0;
            },
            update: function() {
                this.x += this.vx;
                this.y += this.vy;
                this.life--;
                this.alpha = this.life / this.maxLife;
                this.vx *= 0.98;
                this.vy *= 0.98;
            }
        });
    }
}

