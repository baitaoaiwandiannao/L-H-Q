/* ============================================================
   火柴人大战
   ------------------------------------------------------------
   三个火柴小人，头分别用 first.png / second.png / third.png，
   在画面下方互相殴打，带撞击火花、冲击波、震屏、速度线等特效，
   进场后一直循环，不会结束。
   ============================================================ */
(function () {
    'use strict';

    var IMAGES = ['first.png', 'second.png', 'third.png'];

    var canvas = document.getElementById('fightCanvas');
    var backdrop = document.querySelector('.fight-backdrop');
    if (!canvas) return;

    var ctx = canvas.getContext('2d');
    var W = 0, H = 0, DPR = 1;
    var running = false;
    var lastT = 0;
    var shake = 0;
    var time = 0;

    var imgs = [];
    var imgsReady = false;

    var fighters = [];
    var sparks = [];
    var rings = [];
    var motes = [];
    var speedLines = [];

    /* ------------------------- 工具 ------------------------- */
    function rand(a, b) { return a + Math.random() * (b - a); }
    function pick(a) { return a[(Math.random() * a.length) | 0]; }
    function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

    /* ------------------------- 尺寸 ------------------------- */
    function resize() {
        DPR = Math.min(window.devicePixelRatio || 1, 2);
        W = window.innerWidth;
        H = window.innerHeight;
        canvas.width = Math.round(W * DPR);
        canvas.height = Math.round(H * DPR);
        canvas.style.width = W + 'px';
        canvas.style.height = H + 'px';
        ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

        layout();
        initMotes();
        initSpeedLines();
    }

    // 三个小人横向铺开，脚踩同一条地面线
    function layout() {
        var portrait = H > W;
        var groundY, span, scale;

        if (portrait) {
            // 竖屏：屏幕窄，人要大、站位要拉满宽度，地面压到下方
            groundY = H * 0.86;
            span = W * 0.88;
            scale = clamp(W / 430, 0.55, 1.15);
        } else {
            groundY = H * 0.80;
            span = Math.min(W * 0.66, 820);
            scale = clamp(Math.min(W / 1000, H / 700), 0.45, 1.15) * 1.15;
        }

        var cx = W / 2;

        for (var i = 0; i < fighters.length; i++) {
            var f = fighters[i];
            f.baseX = cx + (i - 1) * (span / 2);
            f.groundY = groundY;
            f.scale = scale;
            if (f.x === undefined || f.needsRelayout) f.x = f.baseX;
            f.needsRelayout = false;
        }
    }

    /* ------------------------- 背景粒子 ------------------------- */
    function initMotes() {
        motes = [];
        var n = Math.round(clamp((W * H) / 26000, 24, 90));
        for (var i = 0; i < n; i++) {
            motes.push({
                x: rand(0, W), y: rand(0, H),
                r: rand(0.6, 2.2),
                vy: rand(-14, -3),
                vx: rand(-6, 6),
                a: rand(0.12, 0.5),
                hue: pick(['#ffd700', '#ffffff', '#ff9f6b', '#9ad7ff'])
            });
        }
    }

    function initSpeedLines() {
        speedLines = [];
        var n = Math.round(clamp(W / 90, 10, 26));
        for (var i = 0; i < n; i++) {
            speedLines.push({
                y: rand(H * 0.12, H * 0.92),
                len: rand(60, 220),
                x: rand(-W, W),
                v: rand(500, 1400),
                a: rand(0.05, 0.16)
            });
        }
    }

    /* ------------------------- 火柴人 ------------------------- */
    function Fighter(index) {
        this.index = index;
        this.img = imgs[index];
        this.x = 0;
        this.baseX = 0;
        this.groundY = 0;
        this.scale = 1;
        this.facing = index === 0 ? 1 : (index === 2 ? -1 : 1);
        this.state = 'idle';
        this.stateT = 0;
        this.stateDur = 0;
        this.phase = rand(0, Math.PI * 2);
        this.lean = 0;
        this.flash = 0;       // 受击白光
        this.knock = 0;       // 受击后仰位移
        this.target = null;
        this.cooldown = rand(0.5, 2.0);
        this.armExtend = 0;   // 出拳伸展 0~1
        this.legExtend = 0;
        this.hopY = 0;
        this.bob = rand(0, Math.PI * 2);
    }

    Fighter.prototype.enter = function (delay) {
        this.x = this.baseX + (this.index - 1) * 260;
        this.state = 'enter';
        this.stateT = -delay;
        this.stateDur = 0.55;
    };

    Fighter.prototype.attackRange = function () {
        return 132 * this.scale;
    };

    Fighter.prototype.pickAction = function () {
        var others = fighters.filter(function (f) { return f !== this; }, this);
        this.target = pick(others);

        if (this.target) {
            this.facing = this.target.x >= this.x ? 1 : -1;
        }

        // 离得太远就先冲过去，否则永远够不着对手
        var dist = this.target ? Math.abs(this.target.x - this.x) : 0;
        if (dist > this.attackRange() * 0.75) {
            this.state = 'approach';
            this.stateT = 0;
            this.stateDur = 1.6;   // 上限，够到就提前结束
            return;
        }

        var r = Math.random();
        if (r < 0.60) {
            this.state = 'windup';
            this.stateDur = rand(0.16, 0.28);
        } else if (r < 0.78) {
            this.state = 'kick';
            this.stateDur = rand(0.30, 0.42);
        } else if (r < 0.92) {
            this.state = 'hop';
            this.stateDur = rand(0.34, 0.46);
        } else {
            this.state = 'taunt';
            this.stateDur = rand(0.5, 0.8);
        }
        this.stateT = 0;
    };

    Fighter.prototype.hitBy = function (from, power) {
        this.flash = 1;
        this.knock = (this.x >= from.x ? 1 : -1) * rand(10, 26) * power;
        this.state = 'hurt';
        this.stateT = 0;
        this.stateDur = rand(0.22, 0.36);
        this.armExtend = 0;
        spawnImpact(this.x + this.facing * -18 * this.scale, this.groundY - 96 * this.scale, power);
        shake = Math.min(18, shake + 7 * power);
    };

    Fighter.prototype.update = function (dt) {
        this.stateT += dt;
        this.bob += dt * 3.2;

        // 回位力：出拳 / 起跳都会往前挪，不加拉力的话三个人会越挤越近
        if (this.state !== 'enter') {
            var pull = (this.baseX - this.x);
            if (Math.abs(pull) > 4) {
                this.x += clamp(pull, -1, 1) * 60 * dt;
            }
            // 别跑出屏幕
            this.x = clamp(this.x, 40, W - 40);
        }

        // 状态推进
        if (this.state === 'enter') {
            var k = clamp(this.stateT / this.stateDur, 0, 1);
            var e = 1 - Math.pow(1 - k, 3);
            this.x = this.baseX + (1 - e) * (this.index - 1) * 300;
            this.hopY = Math.sin(k * Math.PI) * 40;
            if (k >= 1) {
                this.state = 'idle';
                this.stateT = 0;
                this.stateDur = rand(0.2, 0.5);
                this.hopY = 0;
            }
            return;
        }

        if (this.state === 'approach') {
            if (!this.target) {
                this.state = 'idle';
                this.stateT = 0;
                this.stateDur = 0.2;
                return;
            }
            this.facing = this.target.x >= this.x ? 1 : -1;
            var dist = Math.abs(this.target.x - this.x);
            this.x += this.facing * 320 * dt;
            this.lean = 0.14 * this.facing;
            this.armExtend = -0.15;
            this.hopY = Math.abs(Math.sin(this.stateT * 16)) * 10;

            if (dist <= this.attackRange() * 0.7 || this.stateT >= this.stateDur) {
                this.hopY = 0;
                this.state = 'windup';
                this.stateT = 0;
                this.stateDur = rand(0.12, 0.22);
            }
            return;
        }

        if (this.state === 'idle') {
            this.armExtend *= 0.82;
            this.legExtend *= 0.82;
            this.lean *= 0.85;
            this.hopY *= 0.8;
            this.cooldown -= dt;
            if (this.stateT > this.stateDur && this.cooldown <= 0) {
                this.pickAction();
                this.cooldown = rand(0.15, 0.7);
            }
            return;
        }

        if (this.state === 'windup') {
            this.armExtend = -0.35;
            this.lean = -0.12 * this.facing;
            if (this.stateT >= this.stateDur) {
                this.state = 'strike';
                this.stateT = 0;
                this.stateDur = 0.16;
            }
            return;
        }

        if (this.state === 'strike') {
            var p = clamp(this.stateT / this.stateDur, 0, 1);
            this.armExtend = p < 0.35 ? p / 0.35 : 1 - (p - 0.35) / 0.65 * 0.9;
            this.lean = 0.22 * this.facing;
            this.x += this.facing * 190 * dt;

            // 命中判定：在这一帧首次触达对手
            if (!this.didHit && this.target) {
                var reach = this.attackRange() * 1.05;
                if (Math.abs(this.x - this.target.x) < reach) {
                    this.didHit = true;
                    this.target.hitBy(this, 1);
                }
            }
            if (this.stateT >= this.stateDur) {
                this.didHit = false;
                this.state = 'idle';
                this.stateT = 0;
                this.stateDur = rand(0.2, 0.5);
            }
            return;
        }

        if (this.state === 'kick') {
            var q = clamp(this.stateT / this.stateDur, 0, 1);
            this.legExtend = q < 0.4 ? q / 0.4 : 1 - (q - 0.4) / 0.6;
            this.lean = -0.18 * this.facing;
            this.x += this.facing * 150 * dt;
            if (!this.didHit && this.target) {
                if (Math.abs(this.x - this.target.x) < this.attackRange() * 1.15) {
                    this.didHit = true;
                    this.target.hitBy(this, 1.25);
                }
            }
            if (this.stateT >= this.stateDur) {
                this.didHit = false;
                this.state = 'idle';
                this.stateT = 0;
                this.stateDur = rand(0.2, 0.5);
            }
            return;
        }

        if (this.state === 'hop') {
            var h = clamp(this.stateT / this.stateDur, 0, 1);
            this.hopY = Math.sin(h * Math.PI) * 46;
            var dir = this.target ? (this.target.x >= this.x ? 1 : -1) : this.facing;
            this.x += dir * 150 * dt;
            if (h >= 1) {
                this.hopY = 0;
                this.state = 'idle';
                this.stateT = 0;
                this.stateDur = rand(0.15, 0.4);
            }
            return;
        }

        if (this.state === 'taunt') {
            this.armExtend = Math.sin(this.stateT * 18) * 0.5;
            if (this.stateT >= this.stateDur) {
                this.state = 'idle';
                this.stateT = 0;
                this.stateDur = rand(0.2, 0.5);
            }
            return;
        }

        if (this.state === 'hurt') {
            this.flash = Math.max(0, this.flash - dt * 3.2);
            this.knock *= 0.86;
            this.lean = 0.3 * -this.facing;
            if (this.stateT >= this.stateDur) {
                this.state = 'idle';
                this.stateT = 0;
                this.stateDur = rand(0.1, 0.3);
                this.cooldown = rand(0.05, 0.3);
            }
        }
    };

    /* ------------------------- 特效 ------------------------- */
    function spawnImpact(x, y, power) {
        var n = Math.round(10 + 10 * power);
        for (var i = 0; i < n; i++) {
            var a = rand(0, Math.PI * 2);
            var sp = rand(80, 340) * power;
            sparks.push({
                x: x, y: y,
                vx: Math.cos(a) * sp,
                vy: Math.sin(a) * sp - 60,
                life: rand(0.25, 0.6),
                max: 0.6,
                size: rand(1.4, 3.4),
                color: pick(['#ffe680', '#ffffff', '#ffb347', '#ff6b6b'])
            });
        }
        rings.push({ x: x, y: y, r: 6, max: 60 + 50 * power, life: 0.35, maxLife: 0.35, power: power });
    }

    function updateEffects(dt) {
        for (var i = sparks.length - 1; i >= 0; i--) {
            var s = sparks[i];
            s.life -= dt;
            if (s.life <= 0) { sparks.splice(i, 1); continue; }
            s.x += s.vx * dt;
            s.y += s.vy * dt;
            s.vy += 900 * dt;
            s.vx *= 0.985;
        }

        for (var j = rings.length - 1; j >= 0; j--) {
            var r = rings[j];
            r.life -= dt;
            if (r.life <= 0) { rings.splice(j, 1); continue; }
            r.r += (r.max - r.r) * dt * 9;
        }

        for (var m = 0; m < motes.length; m++) {
            var mo = motes[m];
            mo.x += mo.vx * dt;
            mo.y += mo.vy * dt;
            if (mo.y < -10) { mo.y = H + 10; mo.x = rand(0, W); }
            if (mo.x < -10) mo.x = W + 10;
            if (mo.x > W + 10) mo.x = -10;
        }

        for (var k = 0; k < speedLines.length; k++) {
            var sl = speedLines[k];
            sl.x += sl.v * dt;
            if (sl.x > W + sl.len) {
                sl.x = -sl.len;
                sl.y = rand(H * 0.12, H * 0.92);
            }
        }

        shake *= 0.88;
        if (shake < 0.3) shake = 0;
    }

    /* ------------------------- 绘制 ------------------------- */
    function drawBackground() {
        // 底部聚光
        var g = ctx.createRadialGradient(W / 2, H * 0.78, 20, W / 2, H * 0.78, Math.max(W, H) * 0.6);
        var pulse = 0.10 + Math.sin(time * 2.2) * 0.035;
        g.addColorStop(0, 'rgba(255, 170, 90, ' + pulse.toFixed(3) + ')');
        g.addColorStop(0.45, 'rgba(255, 90, 120, ' + (pulse * 0.35).toFixed(3) + ')');
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);

        // 速度线
        ctx.save();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        for (var i = 0; i < speedLines.length; i++) {
            var sl = speedLines[i];
            ctx.globalAlpha = sl.a;
            ctx.beginPath();
            ctx.moveTo(sl.x, sl.y);
            ctx.lineTo(sl.x + sl.len, sl.y);
            ctx.stroke();
        }
        ctx.restore();

        // 漂浮光点
        for (var m = 0; m < motes.length; m++) {
            var mo = motes[m];
            ctx.globalAlpha = mo.a;
            ctx.fillStyle = mo.hue;
            ctx.beginPath();
            ctx.arc(mo.x, mo.y, mo.r, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = 1;

        // 地面线
        var gy = H * 0.80;
        var lg = ctx.createLinearGradient(0, gy - 40, 0, gy + 60);
        lg.addColorStop(0, 'rgba(255, 190, 120, 0)');
        lg.addColorStop(0.5, 'rgba(255, 190, 120, 0.14)');
        lg.addColorStop(1, 'rgba(255, 190, 120, 0)');
        ctx.fillStyle = lg;
        ctx.fillRect(0, gy - 40, W, 100);
    }

    function drawFighter(f) {
        var s = f.scale;
        var x = f.x + f.knock;
        var y = f.groundY - f.hopY;

        ctx.save();
        ctx.translate(x, y);
        ctx.scale(f.facing * s, s);

        var lineW = 7;
        var bodyColor = f.flash > 0.05
            ? 'rgba(255, 240, 200, 1)'
            : 'rgba(240, 244, 255, 0.95)';

        var breathe = Math.sin(f.bob) * 2;
        var lean = f.lean;

        var hipY = -70 + breathe * 0.3;
        var shoulderY = -118 + breathe * 0.4;
        var headY = -152 + breathe * 0.5;
        var headR = 26;

        // 影子
        ctx.save();
        ctx.scale(f.facing, 1);
        ctx.globalAlpha = 0.28;
        ctx.fillStyle = '#000';
        ctx.beginPath();
        ctx.ellipse(0, 0, 46, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // 光晕
        ctx.save();
        var glow = ctx.createRadialGradient(0, headY, 8, 0, headY, 120);
        glow.addColorStop(0, 'rgba(255, 220, 150, 0.16)');
        glow.addColorStop(1, 'rgba(255, 220, 150, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, headY, 120, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = bodyColor;
        ctx.lineWidth = lineW;
        ctx.shadowColor = 'rgba(255, 220, 160, 0.75)';
        ctx.shadowBlur = 12;

        // 躯干
        ctx.beginPath();
        ctx.moveTo(lean * 26, shoulderY);
        ctx.lineTo(lean * 8, hipY);
        ctx.stroke();

        // 腿
        var legSwing = Math.sin(f.bob * 0.9) * 8;
        var legF = f.legExtend;
        ctx.beginPath();
        ctx.moveTo(lean * 8, hipY);
        ctx.lineTo(lean * 8 + 18 + legSwing + legF * 34, -36);
        ctx.lineTo(lean * 8 + 26 + legSwing + legF * 58, 0);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(lean * 8, hipY);
        ctx.lineTo(lean * 8 - 16 - legSwing - legF * 20, -36);
        ctx.lineTo(lean * 8 - 26 - legSwing - legF * 30, 0);
        ctx.stroke();

        // 后手
        var armSwing = Math.sin(f.bob * 1.1) * 6;
        ctx.beginPath();
        ctx.moveTo(lean * 26, shoulderY);
        ctx.lineTo(lean * 26 - 24, shoulderY + 30 + armSwing);
        ctx.lineTo(lean * 26 - 34, shoulderY + 58 + armSwing);
        ctx.stroke();

        // 前手（出拳）
        var ext = f.armExtend;
        var handX = lean * 26 + 22 + ext * 62;
        var handY = shoulderY + 24 - ext * 44;
        ctx.beginPath();
        ctx.moveTo(lean * 26, shoulderY);
        ctx.lineTo(lean * 26 + 26 + ext * 40, shoulderY + 14 - ext * 22);
        ctx.lineTo(handX, handY);
        ctx.stroke();

        // 拳头
        ctx.beginPath();
        ctx.arc(handX, handY, 7, 0, Math.PI * 2);
        ctx.fillStyle = bodyColor;
        ctx.fill();

        // 头：圆形裁剪后画图片
        ctx.save();
        ctx.shadowBlur = 0;
        ctx.beginPath();
        ctx.arc(lean * 34, headY, headR, 0, Math.PI * 2);
        ctx.closePath();
        ctx.clip();

        if (f.img && f.img.complete && f.img.naturalWidth) {
            var iw = f.img.naturalWidth;
            var ih = f.img.naturalHeight;
            var side = Math.min(iw, ih);
            var sx = (iw - side) / 2;
            var sy = (ih - side) / 2;
            ctx.drawImage(f.img, sx, sy, side, side, lean * 34 - headR, headY - headR, headR * 2, headR * 2);
        } else {
            ctx.fillStyle = 'rgba(255, 220, 150, 0.25)';
            ctx.fillRect(lean * 34 - headR, headY - headR, headR * 2, headR * 2);
        }

        // 受击闪光：用 lighter 叠加提亮，而不是糊一块纯白把脸盖掉
        if (f.flash > 0.05) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            var fg = ctx.createRadialGradient(
                lean * 34, headY, headR * 0.2,
                lean * 34, headY, headR
            );
            fg.addColorStop(0, 'rgba(255, 245, 210, ' + (f.flash * 0.55).toFixed(3) + ')');
            fg.addColorStop(1, 'rgba(255, 200, 120, ' + (f.flash * 0.18).toFixed(3) + ')');
            ctx.fillStyle = fg;
            ctx.fillRect(lean * 34 - headR, headY - headR, headR * 2, headR * 2);
            ctx.restore();
        }
        ctx.restore();

        // 头圈
        ctx.beginPath();
        ctx.arc(lean * 34, headY, headR, 0, Math.PI * 2);
        ctx.strokeStyle = f.flash > 0.05 ? '#ffffff' : 'rgba(255, 215, 130, 0.9)';
        ctx.lineWidth = 3.5;
        ctx.shadowColor = 'rgba(255, 200, 120, 0.9)';
        ctx.shadowBlur = 16;
        ctx.stroke();

        ctx.restore();
    }

    function drawEffects() {
        // 冲击波
        for (var i = 0; i < rings.length; i++) {
            var r = rings[i];
            var k = 1 - r.life / r.maxLife;
            ctx.save();
            ctx.globalAlpha = (1 - k) * 0.55;
            ctx.strokeStyle = '#ffe8a3';
            ctx.lineWidth = 3 * (1 - k) + 0.6;
            ctx.beginPath();
            ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }

        // 火花
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (var j = 0; j < sparks.length; j++) {
            var s = sparks[j];
            var a = clamp(s.life / s.max, 0, 1);
            ctx.globalAlpha = a;
            ctx.fillStyle = s.color;
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.size * a, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
        ctx.globalAlpha = 1;
    }

    /* ------------------------- 主循环 ------------------------- */
    function frame(t) {
        if (!running) return;

        if (!lastT) lastT = t;
        var dt = (t - lastT) / 1000;
        lastT = t;
        if (dt > 0.05) dt = 0.05;   // 切后台回来不跳帧
        time += dt;

        ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
        ctx.clearRect(0, 0, W, H);

        ctx.save();
        if (shake > 0) {
            ctx.translate(rand(-shake, shake), rand(-shake, shake));
        }

        drawBackground();

        for (var i = 0; i < fighters.length; i++) {
            fighters[i].update(dt);
        }
        // 简单防重叠：拉开最小间距
        for (var a = 0; a < fighters.length; a++) {
            for (var b = a + 1; b < fighters.length; b++) {
                var d = fighters[b].x - fighters[a].x;
                var minD = 74 * fighters[a].scale;
                if (Math.abs(d) < minD) {
                    var push = (minD - Math.abs(d)) / 2 * (d < 0 ? -1 : 1);
                    fighters[a].x -= push;
                    fighters[b].x += push;
                }
            }
        }

        for (var f = 0; f < fighters.length; f++) {
            drawFighter(fighters[f]);
        }

        updateEffects(dt);
        drawEffects();

        ctx.restore();

        requestAnimationFrame(frame);
    }

    /* ------------------------- 启动 ------------------------- */
    function start() {
        if (running) return;
        running = true;

        if (backdrop) backdrop.classList.add('show');
        canvas.classList.add('show');

        fighters = [];
        for (var i = 0; i < IMAGES.length; i++) {
            fighters.push(new Fighter(i));
        }

        resize();
        for (var j = 0; j < fighters.length; j++) {
            fighters[j].enter(j * 0.18);
        }

        lastT = 0;
        requestAnimationFrame(frame);
    }

    window.addEventListener('resize', function () {
        if (running) resize();
    });

    window.BirthdayFight = {
        start: start,
        isRunning: function () { return running; },
        // 调试用：导出当前战斗状态
        debug: function () {
            return {
                running: running,
                time: +time.toFixed(2),
                shake: +shake.toFixed(2),
                sparks: sparks.length,
                rings: rings.length,
                fighters: fighters.map(function (f) {
                    return {
                        i: f.index,
                        state: f.state,
                        x: Math.round(f.x),
                        baseX: Math.round(f.baseX),
                        facing: f.facing,
                        arm: +f.armExtend.toFixed(2),
                        flash: +f.flash.toFixed(2),
                        imgLoaded: !!(f.img && f.img.complete && f.img.naturalWidth)
                    };
                })
            };
        }
    };

    /* ------------------------- 预加载头像 ------------------------- */
    var loaded = 0;
    IMAGES.forEach(function (src, i) {
        var im = new Image();
        im.onload = im.onerror = function () {
            if (++loaded === IMAGES.length) imgsReady = true;
        };
        im.src = src;
        imgs[i] = im;
    });
})();
