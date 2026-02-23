// 音频系统

// 音频上下文
let audioContext = null;
let analyser = null;
let dataArray = null;
let bufferLength = 0;
let audioElement = null;
let sourceNode = null;
let musicFiles = [];
let currentMusicIndex = 0;

// 音效
let glassBreakSound = null;
let eliteFlashSounds = []; // 精英闪光音效
let eliteDashSounds = []; // 精英冲刺音效
let eliteParrySounds = []; // 振刀音效

// 初始化音频系统
function initAudioSystem() {
    try {
        audioContext = new (window.AudioContext || window.webkitAudioContext)();
        analyser = audioContext.createAnalyser();
        analyser.fftSize = 512;
        analyser.smoothingTimeConstant = 0.8;
        bufferLength = analyser.frequencyBinCount;
        dataArray = new Uint8Array(bufferLength);
        
        // 创建音频元素
        audioElement = new Audio();
        audioElement.loop = false; // 单曲不循环，播放完切换下一首
        audioElement.volume = 0.4;
        
        // 监听音乐结束事件
        audioElement.addEventListener('ended', playNextMusic);
        
        // 连接音频节点
        if (!sourceNode) {
            sourceNode = audioContext.createMediaElementSource(audioElement);
            sourceNode.connect(analyser);
            analyser.connect(audioContext.destination);
        }
        
        // 初始化玻璃碎裂音效
        initGlassBreakSound();
        
        // 加载精英冲刺者音效
        loadEliteSounds();
        
        // 扫描music文件夹
        scanMusicFolder();
        
        // 标记音频系统已就绪
        if (typeof loadingState !== 'undefined') {
            loadingState.audioReady = true;
            if (typeof updateLoadingStatus === 'function') {
                updateLoadingStatus();
            }
        }
        
        console.log('✓ 音频系统初始化成功');
        return true;
    } catch (e) {
        console.warn('音频系统初始化失败:', e);
        // 即使失败也标记为就绪，允许游戏继续
        if (typeof loadingState !== 'undefined') {
            loadingState.audioReady = true;
            if (typeof updateLoadingStatus === 'function') {
                updateLoadingStatus();
            }
        }
        return false;
    }
}

// 扫描music文件夹中的音乐文件
function scanMusicFolder() {
    console.log('开始扫描音乐文件夹...');
    
    // 常见的音乐文件名和格式
    const commonMusicFiles = [
        '99% - 三Z-STUDIO HOYO-MiX .mp3'
    ];
    
    let checkedCount = 0;
    
    // 尝试加载每个文件
    commonMusicFiles.forEach(filename => {
        const testAudio = new Audio();
        testAudio.preload = 'metadata';
        testAudio.src = `music/${filename}`;
        
        testAudio.addEventListener('canplaythrough', () => {
            if (!musicFiles.includes(filename)) {
                musicFiles.push(filename);
                console.log(`✓ 找到音乐文件: ${filename}`);
            }
            checkedCount++;
        }, { once: true });
        
        testAudio.addEventListener('loadedmetadata', () => {
            if (!musicFiles.includes(filename)) {
                musicFiles.push(filename);
                console.log(`✓ 找到音乐文件: ${filename}`);
            }
            checkedCount++;
        }, { once: true });
        
        testAudio.addEventListener('error', (e) => {
            checkedCount++;
            // 不显示错误，减少控制台噪音
        }, { once: true });
        
        testAudio.load();
    });
    
    // 检查扫描结果
    setTimeout(() => {
        console.log(`扫描完成，检查了 ${checkedCount}/${commonMusicFiles.length} 个文件`);
        if (musicFiles.length === 0) {
            console.log('⚠ 未找到音乐文件，将使用生成音乐');
        } else {
            console.log(`✓ 共找到 ${musicFiles.length} 个音乐文件:`, musicFiles);
        }
        
        // 标记音乐扫描完成
        if (typeof loadingState !== 'undefined') {
            loadingState.musicScanned = true;
            if (typeof updateLoadingStatus === 'function') {
                updateLoadingStatus();
            }
        }
    }, 2500);
}

// 播放下一首音乐
function playNextMusic() {
    if (musicFiles.length === 0) {
        console.log('没有音乐文件，使用生成音乐');
        generateCyberpunkMusic();
        return;
    }
    
    currentMusicIndex = (currentMusicIndex + 1) % musicFiles.length;
    const nextFile = musicFiles[currentMusicIndex];
    console.log(`播放下一首: ${nextFile}`);
    audioElement.src = `music/${nextFile}`;
    
    audioElement.play().then(() => {
        console.log(`✓ 正在播放: ${nextFile}`);
    }).catch(e => {
        console.error('播放失败:', e);
        // 如果播放失败，尝试下一首
        if (musicFiles.length > 1) {
            musicFiles.splice(currentMusicIndex, 1);
            if (currentMusicIndex >= musicFiles.length) {
                currentMusicIndex = 0;
            }
            setTimeout(() => playNextMusic(), 500);
        } else {
            console.log('所有音乐都无法播放，使用生成音乐');
            generateCyberpunkMusic();
        }
    });
}

// 初始化玻璃碎裂音效（程序生成）
function initGlassBreakSound() {
    if (!audioContext) return;
    
    const sampleRate = audioContext.sampleRate;
    const duration = 1.5;
    const buffer = audioContext.createBuffer(2, sampleRate * duration, sampleRate);
    
    for (let channel = 0; channel < 2; channel++) {
        const data = buffer.getChannelData(channel);
        
        for (let i = 0; i < buffer.length; i++) {
            const t = i / sampleRate;
            let sample = 0;
            
            // 初始冲击
            if (t < 0.1) {
                sample += (Math.random() * 2 - 1) * Math.exp(-t * 20);
            }
            
            // 碎裂声
            sample += (Math.random() * 2 - 1) * 0.3 * Math.exp(-t * 3);
            
            // 高频碎片声
            sample += Math.sin(t * 8000 + Math.random() * 100) * 0.2 * Math.exp(-t * 5);
            
            // 低频震动
            sample += Math.sin(t * 100) * 0.3 * Math.exp(-t * 4);
            
            data[i] = sample * Math.exp(-t * 2);
        }
    }
    
    glassBreakSound = buffer;
}

// 播放玻璃碎裂音效
function playGlassBreakSound(volume = 0.6) {
    if (!audioContext || !glassBreakSound) return;
    
    const source = audioContext.createBufferSource();
    source.buffer = glassBreakSound;
    
    const gainNode = audioContext.createGain();
    gainNode.gain.setValueAtTime(volume, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 1.5);
    
    source.connect(gainNode);
    gainNode.connect(audioContext.destination);
    
    source.start(0);
}

// 加载精英冲刺者音效文件
function loadEliteSounds() {
    console.log('开始加载精英冲刺者音效...');
    
    // 加载闪光音效
    const flashFiles = ['2月23日.MP3'];
    flashFiles.forEach(filename => {
        const audio = new Audio(`sounds/elite-dasher/flash/${filename}`);
        audio.preload = 'auto';
        audio.volume = 0.5;
        audio.addEventListener('canplaythrough', () => {
            eliteFlashSounds.push(audio);
            console.log(`✓ 加载闪光音效: ${filename}`);
        }, { once: true });
        audio.addEventListener('error', (e) => {
            console.warn(`闪光音效加载失败: ${filename}`);
        }, { once: true });
        audio.load();
    });
    
    // 加载振刀音效
    const parryFiles = ['2月23日(2).MP3'];
    parryFiles.forEach(filename => {
        const audio = new Audio(`sounds/elite-dasher/parry/${filename}`);
        audio.preload = 'auto';
        audio.volume = 0.6;
        audio.addEventListener('canplaythrough', () => {
            eliteParrySounds.push(audio);
            console.log(`✓ 加载振刀音效: ${filename}`);
        }, { once: true });
        audio.addEventListener('error', (e) => {
            console.warn(`振刀音效加载失败: ${filename}`);
        }, { once: true });
        audio.load();
    });
    
    // 冲刺音效暂时没有文件，使用程序生成
    console.log('⚠ 冲刺音效文件夹为空，将使用程序生成音效');
}

// 激光音效生成函数
function playLaserSound(level = 1) {
    if (!audioContext) return;

    try {
        const now = audioContext.currentTime;
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        const filter = audioContext.createBiquadFilter();

        // 根据等级设置不同的音效参数
        let startFreq, endFreq, duration, volume;

        switch(level) {
            case 1: // 轻度激光 - 青色
                startFreq = 800;
                endFreq = 400;
                duration = 0.3;
                volume = 0.15;
                oscillator.type = 'sine';
                break;
            case 2: // 中度激光 - 紫色
                startFreq = 600;
                endFreq = 200;
                duration = 0.5;
                volume = 0.25;
                oscillator.type = 'triangle';
                break;
            case 3: // 高强度激光 - 黄色
                startFreq = 400;
                endFreq = 100;
                duration = 0.8;
                volume = 0.35;
                oscillator.type = 'sawtooth';
                break;
            default:
                startFreq = 800;
                endFreq = 400;
                duration = 0.3;
                volume = 0.15;
                oscillator.type = 'sine';
        }

        // 频率扫描效果
        oscillator.frequency.setValueAtTime(startFreq, now);
        oscillator.frequency.exponentialRampToValueAtTime(endFreq, now + duration);

        // 滤波器设置
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(2000, now);
        filter.frequency.exponentialRampToValueAtTime(500, now + duration);
        filter.Q.value = 5;

        // 音量包络
        gainNode.gain.setValueAtTime(0, now);
        gainNode.gain.linearRampToValueAtTime(volume, now + 0.05);
        gainNode.gain.exponentialRampToValueAtTime(0.01, now + duration);

        // 连接音频节点
        oscillator.connect(filter);
        filter.connect(gainNode);
        gainNode.connect(audioContext.destination);

        // 播放
        oscillator.start(now);
        oscillator.stop(now + duration);

    } catch (error) {
        console.error('激光音效播放失败:', error);
    }
}

// 近战攻击音效
function playMeleeSound() {
    if (!audioContext) return;

    try {
        const now = audioContext.currentTime;
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        const filter = audioContext.createBiquadFilter();

        // 快速的"嗖"声
        oscillator.type = 'sawtooth';
        oscillator.frequency.setValueAtTime(600, now);
        oscillator.frequency.exponentialRampToValueAtTime(150, now + 0.15);

        // 滤波器
        filter.type = 'highpass';
        filter.frequency.setValueAtTime(300, now);
        filter.Q.value = 2;

        // 音量包络 - 快速衰减
        gainNode.gain.setValueAtTime(0, now);
        gainNode.gain.linearRampToValueAtTime(0.12, now + 0.02);
        gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.15);

        // 连接
        oscillator.connect(filter);
        filter.connect(gainNode);
        gainNode.connect(audioContext.destination);

        // 播放
        oscillator.start(now);
        oscillator.stop(now + 0.15);

    } catch (error) {
        console.error('近战音效播放失败:', error);
    }
}

// 击中敌人音效（不击杀）
function playHitSound() {
    if (!audioContext) return;

    try {
        const now = audioContext.currentTime;
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();

        // 短促的打击声
        oscillator.type = 'square';
        oscillator.frequency.setValueAtTime(300, now);
        oscillator.frequency.exponentialRampToValueAtTime(100, now + 0.08);

        // 音量包络
        gainNode.gain.setValueAtTime(0, now);
        gainNode.gain.linearRampToValueAtTime(0.08, now + 0.01);
        gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.08);

        // 连接
        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);

        // 播放
        oscillator.start(now);
        oscillator.stop(now + 0.08);

    } catch (error) {
        console.error('击中音效播放失败:', error);
    }
}

// 玩家受击音效（带冷却时间）
let lastPlayerHitSoundTime = 0;
const PLAYER_HIT_SOUND_COOLDOWN = 0.3; // 300毫秒冷却时间

function playPlayerHitSound() {
    if (!audioContext) return;
    
    // 检查冷却时间
    const now = audioContext.currentTime;
    if (now - lastPlayerHitSoundTime < PLAYER_HIT_SOUND_COOLDOWN) {
        return; // 还在冷却中，不播放
    }
    lastPlayerHitSoundTime = now;

    try {
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();

        // 低沉的受击声
        oscillator.type = 'sawtooth';
        oscillator.frequency.setValueAtTime(150, now);
        oscillator.frequency.exponentialRampToValueAtTime(50, now + 0.2);

        // 音量包络
        gainNode.gain.setValueAtTime(0, now);
        gainNode.gain.linearRampToValueAtTime(0.15, now + 0.02);
        gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.2);

        // 连接
        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);

        // 播放
        oscillator.start(now);
        oscillator.stop(now + 0.2);

    } catch (error) {
        console.error('玩家受击音效播放失败:', error);
    }
}

// 经验收集音效
function playExpSound() {
    if (!audioContext) return;

    try {
        const now = audioContext.currentTime;
        
        // 创建两个振荡器形成和谐音
        const osc1 = audioContext.createOscillator();
        const osc2 = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        
        // 清脆的上升音调
        osc1.frequency.setValueAtTime(600, now);
        osc1.frequency.exponentialRampToValueAtTime(1200, now + 0.1);
        osc1.type = 'sine';
        
        osc2.frequency.setValueAtTime(900, now);
        osc2.frequency.exponentialRampToValueAtTime(1800, now + 0.1);
        osc2.type = 'sine';
        
        // 音量包络
        gainNode.gain.setValueAtTime(0.08, now);
        gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.15);
        
        osc1.connect(gainNode);
        osc2.connect(gainNode);
        gainNode.connect(audioContext.destination);
        
        osc1.start(now);
        osc2.start(now);
        osc1.stop(now + 0.15);
        osc2.stop(now + 0.15);
    } catch (error) {
        console.error('经验音效播放失败:', error);
    }
}

// 播放背景音乐
function playBackgroundMusic() {
    if (!audioContext) {
        if (!initAudioSystem()) {
            console.warn('音频系统未初始化');
            return;
        }
    }
    
    if (audioContext.state === 'suspended') {
        console.log('恢复音频上下文');
        audioContext.resume();
    }
    
    if (audioElement && audioElement.paused) {
        if (musicFiles.length > 0) {
            // 播放找到的音乐文件
            const musicFile = musicFiles[currentMusicIndex];
            console.log(`尝试播放: ${musicFile}`);
            audioElement.src = `music/${musicFile}`;
            
            // 添加加载事件监听
            audioElement.addEventListener('loadeddata', () => {
                console.log(`音乐文件已加载: ${musicFile}`);
            }, { once: true });
            
            audioElement.play().then(() => {
                console.log(`✓ 正在播放: ${musicFile}`);
            }).catch(e => {
                console.error('音乐播放失败:', e);
                console.log('错误详情:', e.message);
                
                // 如果第一首播放失败，尝试下一首
                if (musicFiles.length > 1) {
                    console.log('尝试播放下一首...');
                    musicFiles.splice(currentMusicIndex, 1);
                    currentMusicIndex = 0;
                    setTimeout(() => playBackgroundMusic(), 500);
                } else {
                    console.log('所有音乐文件都无法播放，使用生成音乐');
                    generateCyberpunkMusic();
                }
            });
        } else {
            // 使用生成音乐
            console.log('没有音乐文件，使用生成音乐');
            generateCyberpunkMusic();
        }
    }
}

// 暂停背景音乐
function pauseBackgroundMusic() {
    if (audioElement && !audioElement.paused) {
        audioElement.pause();
    }
}

// 获取音频频率数据
function getAudioData() {
    if (!analyser || !dataArray) return null;
    
    analyser.getByteFrequencyData(dataArray);
    return dataArray;
}

// 计算低音强度（用于镜头抖动）
function getBassIntensity() {
    const audioData = getAudioData();
    if (!audioData) return 0;
    
    let sum = 0;
    for (let i = 0; i < 12; i++) {
        sum += audioData[i];
    }
    
    return (sum / 12) / 255;
}

// 计算中频强度（用于荧光效果）
function getMidIntensity() {
    const audioData = getAudioData();
    if (!audioData) return 0;
    
    let sum = 0;
    for (let i = 12; i < 40; i++) {
        sum += audioData[i];
    }
    
    return (sum / 28) / 255;
}

// 计算整体音量
function getOverallVolume() {
    const audioData = getAudioData();
    if (!audioData) return 0;
    
    let sum = 0;
    for (let i = 0; i < bufferLength; i++) {
        sum += audioData[i];
    }
    
    return (sum / bufferLength) / 255;
}

// 生成赛博朋克风格音乐（备用）
function generateCyberpunkMusic() {
    if (!audioContext) {
        if (!initAudioSystem()) return;
    }
    
    const oscillator1 = audioContext.createOscillator();
    const oscillator2 = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    
    oscillator1.type = 'sawtooth';
    oscillator2.type = 'square';
    
    oscillator1.frequency.setValueAtTime(110, audioContext.currentTime);
    oscillator2.frequency.setValueAtTime(220, audioContext.currentTime);
    
    gainNode.gain.setValueAtTime(0.15, audioContext.currentTime);
    
    oscillator1.connect(gainNode);
    oscillator2.connect(gainNode);
    gainNode.connect(analyser);
    
    oscillator1.start();
    oscillator2.start();
    
    let beatCount = 0;
    setInterval(() => {
        if (gameState.running && !gameState.paused) {
            beatCount++;
            const freq1 = 110 + (beatCount % 4) * 55;
            const freq2 = 220 + (beatCount % 8) * 27.5;
            
            oscillator1.frequency.setValueAtTime(freq1, audioContext.currentTime);
            oscillator2.frequency.setValueAtTime(freq2, audioContext.currentTime);
        }
    }, 400);
}

// 用户交互后启动音频（在开始菜单时预初始化）
function startAudioOnInteraction() {
    console.log('预初始化音频系统');
    initAudioSystem();
}

// 页面加载时立即初始化
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startAudioOnInteraction);
} else {
    startAudioOnInteraction();
}


// 精英敌人蓄力音效
function playEliteChargeSound() {
    if (!audioContext) return;

    try {
        const now = audioContext.currentTime;
        const duration = 0.8; // 蓄力音效持续时间
        
        // 创建低频震动音
        const osc1 = audioContext.createOscillator();
        const osc2 = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        
        // 低频震动，逐渐加快
        osc1.type = 'sawtooth';
        osc1.frequency.setValueAtTime(40, now);
        osc1.frequency.exponentialRampToValueAtTime(120, now + duration);
        
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(80, now);
        osc2.frequency.exponentialRampToValueAtTime(240, now + duration);
        
        // 音量逐渐增强
        gainNode.gain.setValueAtTime(0.05, now);
        gainNode.gain.linearRampToValueAtTime(0.15, now + duration);
        
        osc1.connect(gainNode);
        osc2.connect(gainNode);
        gainNode.connect(audioContext.destination);
        
        osc1.start(now);
        osc2.start(now);
        osc1.stop(now + duration);
        osc2.stop(now + duration);
    } catch (error) {
        console.error('精英蓄力音效播放失败:', error);
    }
}

// 精英敌人冲刺音效
function playEliteDashSound() {
    if (!audioContext) return;

    try {
        const now = audioContext.currentTime;
        
        // 创建快速冲刺音效
        const osc = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        const filter = audioContext.createBiquadFilter();
        
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(200, now);
        osc.frequency.exponentialRampToValueAtTime(80, now + 0.3);
        
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(2000, now);
        filter.frequency.exponentialRampToValueAtTime(400, now + 0.3);
        
        gainNode.gain.setValueAtTime(0.2, now);
        gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
        
        osc.connect(filter);
        filter.connect(gainNode);
        gainNode.connect(audioContext.destination);
        
        osc.start(now);
        osc.stop(now + 0.3);
    } catch (error) {
        console.error('精英冲刺音效播放失败:', error);
    }
}

// 精英敌人闪光提示音效
function playEliteFlashSound() {
    // 优先使用加载的音效文件
    if (eliteFlashSounds.length > 0) {
        const sound = eliteFlashSounds[Math.floor(Math.random() * eliteFlashSounds.length)].cloneNode();
        sound.volume = 0.5;
        sound.play().catch(e => console.warn('闪光音效播放失败:', e));
        return;
    }
    
    // 备用：程序生成音效
    if (!audioContext) return;

    try {
        const now = audioContext.currentTime;
        
        // 创建清脆的警告音
        const osc1 = audioContext.createOscillator();
        const osc2 = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        
        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(1200, now);
        osc1.frequency.exponentialRampToValueAtTime(1800, now + 0.1);
        
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(1600, now);
        osc2.frequency.exponentialRampToValueAtTime(2400, now + 0.1);
        
        gainNode.gain.setValueAtTime(0.15, now);
        gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.15);
        
        osc1.connect(gainNode);
        osc2.connect(gainNode);
        gainNode.connect(audioContext.destination);
        
        osc1.start(now);
        osc2.start(now);
        osc1.stop(now + 0.15);
        osc2.stop(now + 0.15);
    } catch (error) {
        console.error('精英闪光音效播放失败:', error);
    }
}

// 振刀反击音效
function playParrySound() {
    // 优先使用加载的音效文件
    if (eliteParrySounds.length > 0) {
        const sound = eliteParrySounds[Math.floor(Math.random() * eliteParrySounds.length)].cloneNode();
        sound.volume = 0.6;
        sound.play().catch(e => console.warn('振刀音效播放失败:', e));
        return;
    }
    
    // 备用：程序生成音效
    if (!audioContext) return;

    try {
        const now = audioContext.currentTime;
        
        // 创建强力的金属碰撞音
        const osc1 = audioContext.createOscillator();
        const osc2 = audioContext.createOscillator();
        const osc3 = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        const filter = audioContext.createBiquadFilter();
        
        // 多层次的金属音
        osc1.type = 'square';
        osc1.frequency.setValueAtTime(800, now);
        osc1.frequency.exponentialRampToValueAtTime(200, now + 0.2);
        
        osc2.type = 'sawtooth';
        osc2.frequency.setValueAtTime(1200, now);
        osc2.frequency.exponentialRampToValueAtTime(300, now + 0.2);
        
        osc3.type = 'sine';
        osc3.frequency.setValueAtTime(2400, now);
        osc3.frequency.exponentialRampToValueAtTime(600, now + 0.2);
        
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(1000, now);
        filter.Q.setValueAtTime(5, now);
        
        gainNode.gain.setValueAtTime(0.25, now);
        gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
        
        osc1.connect(filter);
        osc2.connect(filter);
        osc3.connect(filter);
        filter.connect(gainNode);
        gainNode.connect(audioContext.destination);
        
        osc1.start(now);
        osc2.start(now);
        osc3.start(now);
        osc1.stop(now + 0.3);
        osc2.stop(now + 0.3);
        osc3.stop(now + 0.3);
    } catch (error) {
        console.error('振刀音效播放失败:', error);
    }
}
