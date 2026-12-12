/* ============================================================
   图片雪花
   ------------------------------------------------------------
   等开场动画（粒子蛋糕 + 祝福文字 + 副标题）播完之后，
   first.png / second.png / third.png 三张图片开始像雪花一样飘落：
     · 出现位置、最小/最大尺寸、下落速度都是随机的
     · 边下落边自转（方向、快慢随机），并左右轻轻摆动
     · 落到底部后回到顶部重新飘，形成持续的“雪”
   ------------------------------------------------------------
   想调节效果，改下面 CONFIG 里的数字即可。
   ============================================================ */
(function () {
    'use strict';

    /* ------------------------- 可调参数 ------------------------- */
    var CONFIG = {
        images: ['first.png', 'second.png', 'third.png'], // 三张图片（相对 HTML 的路径）
        startDelay: 7000,   // 兜底：最晚多少毫秒后开始下雪（正常情况下由动画结束事件触发）
        maxFlakes: 18,      // 同屏最多几片
        minSize: 34,        // 最小宽度（px）
        maxSize: 110,       // 最大宽度（px）
        minSpeed: 42,       // 最慢下落速度（px/秒）
        maxSpeed: 135,      // 最快下落速度（px/秒）
        spawnBase: 430      // 每隔多少毫秒生成一片（实际会在 ±45% 内随机）
    };

    /* ------------------------- 基础工具 ------------------------- */
    function rand(min, max) {
        return min + Math.random() * (max - min);
    }

    function pick(list) {
        return list[(Math.random() * list.length) | 0];
    }

    var reduceMotion = !!(window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    var maxFlakes = reduceMotion ? 8 : CONFIG.maxFlakes;
    var speedScale = reduceMotion ? 0.5 : 1;

    var width = window.innerWidth;
    var height = window.innerHeight;

    /* ------------------------- 雪花容器 ------------------------- */
    var layer = document.createElement('div');
    layer.className = 'snow-layer';
    layer.setAttribute('aria-hidden', 'true');
    document.body.appendChild(layer);

    var flakes = [];

    /* ------------------------- 单张图片雪花 ------------------------- */
    function Flake() {
        var el = document.createElement('img');
        el.className = 'snow-flake';
        el.src = pick(CONFIG.images);
        el.alt = '';
        el.draggable = false;

        this.el = el;
        this.t = rand(0, 10);      // 摆动相位，避免所有图片同步摆动
        this.reset(true);

        layer.appendChild(el);
    }

    // fresh = true 表示首次出场（从屏幕上方不同高度开始，不会突兀地凭空出现）
    Flake.prototype.reset = function (fresh) {
        var size = rand(CONFIG.minSize, CONFIG.maxSize);
        // depth：0 = 远处的小图，1 = 近处的大图
        var depth = (size - CONFIG.minSize) / (CONFIG.maxSize - CONFIG.minSize);

        this.size = size;
        this.speed = rand(CONFIG.minSpeed, CONFIG.maxSpeed) * (0.6 + depth * 0.7) * speedScale;
        this.x = rand(0, Math.max(width - size, 1));
        this.y = fresh
            ? -size - rand(0, height * 1.1)
            : -size - rand(0, 140);
        this.swayAmp = rand(10, 46) * (0.7 + depth * 0.6);   // 左右摆动幅度
        this.swayFreq = rand(0.3, 0.9);                       // 摆动快慢
        this.rot = rand(0, 360);
        this.rotSpeed = rand(-40, 40) * (0.5 + depth * 0.8);  // 正负 = 顺/逆时针
        this.alpha = rand(0.55, 0.95) * (0.75 + depth * 0.25);
        this.fade = fresh ? 1 : 0;                            // 重新飘落时淡入

        this.el.style.width = size.toFixed(1) + 'px';
        this.el.style.opacity = fresh ? this.alpha.toFixed(3) : '0';
        this.el.style.transform =
            'translate3d(' + this.x.toFixed(2) + 'px,' + this.y.toFixed(2) + 'px,0) rotate(' +
            this.rot.toFixed(2) + 'deg)';
    };

    Flake.prototype.update = function (dt) {
        this.t += dt;
        this.y += this.speed * dt;
        this.rot += this.rotSpeed * dt;

        if (this.fade < 1) {
            this.fade = Math.min(1, this.fade + dt / 0.7);
        }

        // 以正弦波左右摆动，看起来像被风吹着飘
        var sway = Math.sin(this.t * this.swayFreq * Math.PI * 2) * this.swayAmp;
        var x = this.x + sway;

        this.el.style.opacity = (this.alpha * this.fade).toFixed(3);
        this.el.style.transform =
            'translate3d(' + x.toFixed(2) + 'px,' + this.y.toFixed(2) + 'px,0) rotate(' +
            this.rot.toFixed(2) + 'deg)';

        if (this.y > height + this.size * 1.2) {
            this.reset(false);   // 飘出屏幕底部 → 回到顶部重新飘
        }
    };

    /* ------------------------- 主循环 ------------------------- */
    var lastTime = 0;
    var running = false;

    function tick(now) {
        if (!lastTime) lastTime = now;
        var dt = (now - lastTime) / 1000;
        lastTime = now;
        if (dt > 0.1) dt = 0.1;   // 切到后台再回来时，避免雪花瞬间跳跃

        for (var i = 0; i < flakes.length; i++) {
            flakes[i].update(dt);
        }
        requestAnimationFrame(tick);
    }

    function start() {
        if (running) return;
        running = true;

        // 逐步生成，雪是“渐渐下起来”的，而不是一下子铺满屏幕
        (function addOne() {
            if (flakes.length < maxFlakes) {
                flakes.push(new Flake());
                setTimeout(addOne, CONFIG.spawnBase * rand(0.55, 1.45));
            }
        })();

        requestAnimationFrame(tick);
    }

    /* ------------------------- 触发时机 ------------------------- */
    // “这个 html 运行完” = 开场动画播完（副标题最后一段动画结束）
    var started = false;
    function beginOnce() {
        if (started) return;
        started = true;
        start();
    }

    /* ------------------------------------------------------------
       启动方式：现在由 js/audio.js 在 happy.mp3 播完之后调用
       window.BirthdaySnow.start()，不再自己按动画结束时间抢跑。
       如果 audio.js 没加载（例如单独调试本文件），仍保留原来的
       兜底逻辑，避免页面永远不下雪。
       ------------------------------------------------------------ */
    window.BirthdaySnow = {
        start: beginOnce,
        isStarted: function () { return started; }
    };

    if (!window.__BIRTHDAY_AUDIO_CONTROLLED__) {
        var subtitle = document.querySelector('.subtitle');
        if (subtitle) {
            subtitle.addEventListener('animationend', function () {
                setTimeout(beginOnce, 500);
            }, { once: true });
        }
        // 兜底：即使动画事件没有触发（例如浏览器差异），到点也照常开始
        setTimeout(beginOnce, CONFIG.startDelay);
    }

    /* ------------------------- 窗口尺寸变化 ------------------------- */
    window.addEventListener('resize', function () {
        width = window.innerWidth;
        height = window.innerHeight;
        for (var i = 0; i < flakes.length; i++) {
            var f = flakes[i];
            f.x = Math.min(f.x, Math.max(width - f.size, 1));
        }
    });
})();
