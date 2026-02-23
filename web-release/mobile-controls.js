// 移动端控制系统

const mobileControls = {
    enabled: false,
    joystick: {
        active: false,
        startX: 0,
        startY: 0,
        currentX: 0,
        currentY: 0,
        deltaX: 0,
        deltaY: 0,
        maxDistance: 40
    },
    buttons: {
        attack: false,
        laser: false,
        laserCharging: false
    }
};

// 检测是否为移动设备
function isMobileDevice() {
    return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) ||
           (window.innerWidth <= 768);
}

// 初始化移动端控制
function initMobileControls() {
    if (!isMobileDevice()) {
        return;
    }
    
    mobileControls.enabled = true;
    const mobileControlsDiv = document.getElementById('mobile-controls');
    if (mobileControlsDiv) {
        mobileControlsDiv.style.display = 'block';
    }
    
    console.log('移动端控制已启用');
    
    // 初始化虚拟摇杆
    initJoystick();
    
    // 初始化按钮
    initButtons();
    
    // 禁用默认的触摸行为
    document.addEventListener('touchmove', (e) => {
        if (e.target.closest('#mobile-controls')) {
            e.preventDefault();
        }
    }, { passive: false });
}

// 初始化虚拟摇杆
function initJoystick() {
    const container = document.getElementById('joystick-container');
    const stick = document.getElementById('joystick-stick');
    
    if (!container || !stick) return;
    
    container.addEventListener('touchstart', (e) => {
        e.preventDefault();
        const touch = e.touches[0];
        const rect = container.getBoundingClientRect();
        
        mobileControls.joystick.active = true;
        mobileControls.joystick.startX = rect.left + rect.width / 2;
        mobileControls.joystick.startY = rect.top + rect.height / 2;
        
        updateJoystick(touch.clientX, touch.clientY);
    });
    
    container.addEventListener('touchmove', (e) => {
        e.preventDefault();
        if (!mobileControls.joystick.active) return;
        
        const touch = e.touches[0];
        updateJoystick(touch.clientX, touch.clientY);
    });
    
    container.addEventListener('touchend', (e) => {
        e.preventDefault();
        resetJoystick();
    });
    
    container.addEventListener('touchcancel', (e) => {
        e.preventDefault();
        resetJoystick();
    });
}

// 更新摇杆位置
function updateJoystick(touchX, touchY) {
    const stick = document.getElementById('joystick-stick');
    if (!stick) return;
    
    const deltaX = touchX - mobileControls.joystick.startX;
    const deltaY = touchY - mobileControls.joystick.startY;
    const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
    
    if (distance > mobileControls.joystick.maxDistance) {
        const angle = Math.atan2(deltaY, deltaX);
        mobileControls.joystick.currentX = Math.cos(angle) * mobileControls.joystick.maxDistance;
        mobileControls.joystick.currentY = Math.sin(angle) * mobileControls.joystick.maxDistance;
    } else {
        mobileControls.joystick.currentX = deltaX;
        mobileControls.joystick.currentY = deltaY;
    }
    
    // 更新摇杆视觉位置
    stick.style.transform = `translate(calc(-50% + ${mobileControls.joystick.currentX}px), calc(-50% + ${mobileControls.joystick.currentY}px))`;
    
    // 计算归一化的方向
    mobileControls.joystick.deltaX = mobileControls.joystick.currentX / mobileControls.joystick.maxDistance;
    mobileControls.joystick.deltaY = mobileControls.joystick.currentY / mobileControls.joystick.maxDistance;
}

// 重置摇杆
function resetJoystick() {
    const stick = document.getElementById('joystick-stick');
    if (!stick) return;
    
    mobileControls.joystick.active = false;
    mobileControls.joystick.currentX = 0;
    mobileControls.joystick.currentY = 0;
    mobileControls.joystick.deltaX = 0;
    mobileControls.joystick.deltaY = 0;
    
    stick.style.transform = 'translate(-50%, -50%)';
}

// 初始化按钮
function initButtons() {
    // 攻击按钮
    const attackButton = document.getElementById('attack-button');
    if (attackButton) {
        attackButton.addEventListener('touchstart', (e) => {
            e.preventDefault();
            mobileControls.buttons.attack = true;
            vibrate(10);
            performMeleeAttack();
        });
        
        attackButton.addEventListener('touchend', (e) => {
            e.preventDefault();
            mobileControls.buttons.attack = false;
        });
    }
    
    // 振刀按钮
    const parryButton = document.getElementById('parry-button');
    if (parryButton) {
        parryButton.addEventListener('touchstart', (e) => {
            e.preventDefault();
            vibrate(15);
            // 触发振刀
            if (gameState.player && gameState.canControl && typeof performParry === 'function') {
                performParry();
            }
        });
    }
    
    // 激光按钮（长按蓄力）
    const laserButton = document.getElementById('laser-button');
    if (laserButton) {
        laserButton.addEventListener('touchstart', (e) => {
            e.preventDefault();
            mobileControls.buttons.laser = true;
            mobileControls.buttons.laserCharging = true;
            vibrate(10);
            
            // 开始蓄力
            if (gameState.player && !gameState.player.isCharging && gameState.canControl) {
                gameState.player.isCharging = true;
                gameState.player.chargeTime = 0;
                
                // 记录蓄力角度（使用摇杆方向或玩家朝向）
                if (mobileControls.joystick.active) {
                    gameState.player.chargingAngle = Math.atan2(
                        mobileControls.joystick.deltaY,
                        mobileControls.joystick.deltaX
                    );
                } else {
                    gameState.player.chargingAngle = Math.atan2(
                        gameState.mouseWorldY - gameState.player.y,
                        gameState.mouseWorldX - gameState.player.x
                    );
                }
            }
        });
        
        laserButton.addEventListener('touchend', (e) => {
            e.preventDefault();
            mobileControls.buttons.laser = false;
            mobileControls.buttons.laserCharging = false;
            
            // 释放激光
            if (gameState.player && gameState.player.isCharging) {
                vibrate(20);
                releaseLaser();
            }
        });
        
        laserButton.addEventListener('touchcancel', (e) => {
            e.preventDefault();
            mobileControls.buttons.laser = false;
            mobileControls.buttons.laserCharging = false;
            
            if (gameState.player) {
                gameState.player.isCharging = false;
                gameState.player.chargeTime = 0;
            }
        });
    }
    
    // 交互按钮（E键）
    const interactButton = document.getElementById('interact-button');
    if (interactButton) {
        interactButton.addEventListener('touchstart', (e) => {
            e.preventDefault();
            vibrate(10);
            if (gameState.waveResting && gameState.shopOrb && !gameState.shopOpen) {
                if (gameState.shopOrb.canInteract(gameState.player)) {
                    openShop();
                }
            }
        });
    }
    
    // 下一波按钮（R键）
    const nextWaveButton = document.getElementById('next-wave-button');
    if (nextWaveButton) {
        nextWaveButton.addEventListener('touchstart', (e) => {
            e.preventDefault();
            vibrate(10);
            if (gameState.waveResting && !gameState.shopOpen) {
                startNextWave();
            }
        });
    }
    
    // 暂停按钮
    const pauseButton = document.getElementById('pause-button');
    if (pauseButton) {
        pauseButton.addEventListener('touchstart', (e) => {
            e.preventDefault();
            vibrate(10);
            if (gameState.shopOpen) {
                closeShop();
            } else {
                gameState.paused = !gameState.paused;
            }
        });
    }
}

// 振动反馈函数
function vibrate(duration = 10) {
    if (navigator.vibrate) {
        navigator.vibrate(duration);
    }
}

// 更新移动端按钮可见性
function updateMobileButtonVisibility() {
    if (!mobileControls.enabled) return;
    
    const interactButton = document.getElementById('interact-button');
    const nextWaveButton = document.getElementById('next-wave-button');
    
    // 显示/隐藏交互按钮
    if (interactButton) {
        if (gameState.waveResting && gameState.shopOrb && !gameState.shopOpen) {
            if (gameState.shopOrb.canInteract(gameState.player)) {
                interactButton.style.display = 'flex';
            } else {
                interactButton.style.display = 'none';
            }
        } else {
            interactButton.style.display = 'none';
        }
    }
    
    // 显示/隐藏下一波按钮
    if (nextWaveButton) {
        if (gameState.waveResting && !gameState.shopOpen) {
            nextWaveButton.style.display = 'flex';
        } else {
            nextWaveButton.style.display = 'none';
        }
    }
}

// 应用摇杆输入到玩家移动
function applyJoystickToPlayer() {
    if (!mobileControls.enabled || !mobileControls.joystick.active) return;
    
    if (gameState.player && gameState.canControl) {
        const speed = gameState.player.speed * (1 + gameState.playerUpgrades.moveSpeedBonus);
        gameState.player.x += mobileControls.joystick.deltaX * speed;
        gameState.player.y += mobileControls.joystick.deltaY * speed;
        
        // 边界检查
        gameState.player.x = Math.max(gameState.player.size, Math.min(config.worldWidth - gameState.player.size, gameState.player.x));
        gameState.player.y = Math.max(gameState.player.size, Math.min(config.worldHeight - gameState.player.size, gameState.player.y));
        
        // 更新鼠标世界坐标（用于攻击方向）
        if (mobileControls.joystick.deltaX !== 0 || mobileControls.joystick.deltaY !== 0) {
            const angle = Math.atan2(mobileControls.joystick.deltaY, mobileControls.joystick.deltaX);
            const distance = 100;
            gameState.mouseWorldX = gameState.player.x + Math.cos(angle) * distance;
            gameState.mouseWorldY = gameState.player.y + Math.sin(angle) * distance;
        }
    }
}

// 页面加载时初始化
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initMobileControls);
} else {
    initMobileControls();
}

// 导出供游戏循环使用
if (typeof window !== 'undefined') {
    window.mobileControls = mobileControls;
    window.applyJoystickToPlayer = applyJoystickToPlayer;
    window.updateMobileButtonVisibility = updateMobileButtonVisibility;
}
