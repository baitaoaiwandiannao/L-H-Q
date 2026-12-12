/* ============================================================
   音频流程控制
   ------------------------------------------------------------
   时间线（从点击开始算起）：
     0s          → 播放 happy.mp3
     18s         → happy 淡出停止（该曲实际 32.6s，按需求截取前 18s）
                 → 图片开始飘落 + silly-funk.mp3 循环播放
     18 + 30s    → 火柴人登场开打，之后一直循环

   说明：浏览器禁止无交互自动播放有声媒体，所以需要一个“点击开始”。
   ============================================================ */
(function () {
    'use strict';

    var CONFIG = {
        happySrc: 'music/happy.mp3',
        funkSrc: 'music/silly-funk.mp3',
        happySeconds: 18,     // happy.mp3 播放时长（到点即停，然后开始飘落）
        fadeOut: 0.8,         // 停止前的淡出时长（秒），避免生硬截断
        funkVolume: 0.85,
        fightDelay: 30        // 图片开始飘落后多少秒，火柴人登场
    };

    var happy = new Audio();
    var funk = new Audio();

    happy.preload = 'auto';
    funk.preload = 'auto';
    funk.loop = true;
    funk.volume = CONFIG.funkVolume;

    var started = false;
    var muted = false;
    var fightTimer = null;

    /* ------------------------- UI ------------------------- */
    var startHint = document.querySelector('.start-hint');
    var startBtn = document.querySelector('.start-btn');
    var muteBtn = document.querySelector('.mute-btn');

    function hideStart() {
        if (startHint) startHint.classList.add('hidden');
    }

    function showMute() {
        if (muteBtn) muteBtn.classList.add('show');
    }

    if (muteBtn) {
        muteBtn.textContent = '🔊';
        muteBtn.addEventListener('click', function () {
            muted = !muted;
            happy.muted = muted;
            funk.muted = muted;
            muteBtn.textContent = muted ? '🔇' : '🔊';
        });
    }

    /* ------------------------- 阶段 1：happy.mp3 ------------------------- */
    var lastPlayError = null;

    function playHappy() {
        happy.src = CONFIG.happySrc;
        happy.volume = 1;

        var p = happy.play();
        if (p && p.catch) {
            p.catch(function (err) {
                // 记录原因，便于排查（正常点击不会被拒绝）
                lastPlayError = (err && err.name) + ': ' + (err && err.message);
                // 播放被拒绝：不阻塞后续流程，直接进入飘落阶段
                beginSnowfall();
            });
        }

        // 到点截停：先淡出再暂停
        setTimeout(function () {
            fadeOutAndStop(happy, CONFIG.fadeOut, beginSnowfall);
        }, CONFIG.happySeconds * 1000);

        // 曲目本身短于设定时长时，以 ended 为准
        happy.addEventListener('ended', function () {
            if (!snowStarted) beginSnowfall();
        }, { once: true });
    }

    function fadeOutAndStop(audio, seconds, done) {
        var from = audio.volume;
        var steps = Math.max(1, Math.round(seconds * 20));
        var i = 0;
        var timer = setInterval(function () {
            i++;
            audio.volume = Math.max(0, from * (1 - i / steps));
            if (i >= steps) {
                clearInterval(timer);
                audio.pause();
                audio.currentTime = 0;
                audio.volume = from;
                if (done) done();
            }
        }, (seconds * 1000) / steps);
    }

    /* ------------------------- 阶段 2：飘落 + 循环音乐 ------------------------- */
    var snowStarted = false;

    function beginSnowfall() {
        if (snowStarted) return;
        snowStarted = true;

        // 图片开始飘落
        if (window.BirthdaySnow && window.BirthdaySnow.start) {
            window.BirthdaySnow.start();
        }

        // 背景音乐循环
        funk.src = CONFIG.funkSrc;
        var p = funk.play();
        if (p && p.catch) p.catch(function () { /* 忽略 */ });

        // 阶段 3：30 秒后火柴人开打
        clearTimeout(fightTimer);
        fightTimer = setTimeout(function () {
            if (window.BirthdayFight && window.BirthdayFight.start) {
                window.BirthdayFight.start();
            }
        }, CONFIG.fightDelay * 1000);
    }

    /* ------------------------- 启动 ------------------------- */
    function startAll() {
        if (started) return;
        started = true;

        hideStart();
        showMute();
        playHappy();
    }

    if (startBtn) {
        startBtn.addEventListener('click', startAll);
    } else {
        // 没有按钮时兜底：等第一次点击页面就开始
        document.addEventListener('click', startAll, { once: true });
    }

    // 对外暴露，便于手动调试
    window.BirthdayAudio = {
        start: startAll,
        skipToSnow: beginSnowfall,
        stop: function () {
            happy.pause();
            funk.pause();
        },
        // 调试用：查看当前两个音轨的真实状态
        debug: function () {
            return {
                started: started,
                muted: muted,
                snowStarted: snowStarted,
                lastPlayError: lastPlayError,
                happy: { src: happy.src.split('/').pop(), paused: happy.paused, t: +happy.currentTime.toFixed(2), dur: +(happy.duration || 0).toFixed(2), vol: +happy.volume.toFixed(2), err: happy.error && happy.error.code },
                funk: { src: funk.src.split('/').pop(), paused: funk.paused, t: +funk.currentTime.toFixed(2), dur: +(funk.duration || 0).toFixed(2), vol: +funk.volume.toFixed(2), loop: funk.loop, err: funk.error && funk.error.code }
            };
        }
    };
})();
