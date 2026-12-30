// Sound effects for the Kill Bill viewer.
// They are synthesized with the Web Audio API, so no audio files are needed.
// Browsers only allow audio after a user gesture: unlock() is called on the
// first click or key press.

var Sound = (function () {

    var ctx = null;        // AudioContext, created lazily.
    var fxOut = null;      // Gain node for the effects.
    var noiseBuf = null;   // One second of white noise, reused by several sounds.

    var enabled = true;    // Sound on.

    try {
        if (window.localStorage.getItem("killbill_sound") == "off") enabled = false;
    } catch (e) { }


    function ensureContext () {
        if (ctx) return true;
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        ctx = new AC();
        fxOut = ctx.createGain();
        fxOut.gain.value = 0.35;
        fxOut.connect(ctx.destination);
        noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        var d = noiseBuf.getChannelData(0);
        for (var i = 0; i < d.length; ++i) d[i] = Math.random()*2 - 1;
        return true;
    }


    function unlock () {
        if (!enabled) return;
        if (!ensureContext()) return;
        if (ctx.state == "suspended") ctx.resume();
    }


    // *****************************************************************
    // Basic instruments. t is an absolute time (ctx.currentTime based)
    // and out the node to connect to.
    // *****************************************************************

    // An oscillator of the given type from frequency f0 to f1 during dur seconds.
    function osc (out, t, type, f0, f1, dur, vol, cutoff) {
        var o = ctx.createOscillator();
        var g = ctx.createGain();
        o.type = type;
        o.frequency.setValueAtTime(f0, t);
        if (f1 != f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        if (cutoff) {
            var f = ctx.createBiquadFilter();
            f.type = "lowpass";
            f.frequency.value = cutoff;
            o.connect(f);
            f.connect(g);
        }
        else o.connect(g);
        g.connect(out);
        o.start(t);
        o.stop(t + dur + 0.05);
    }

    // Filtered noise during dur seconds.
    function noiseAt (out, t, filterType, freq, q, dur, vol) {
        var s = ctx.createBufferSource();
        var f = ctx.createBiquadFilter();
        var g = ctx.createGain();
        s.buffer = noiseBuf;
        f.type = filterType;
        f.frequency.value = freq;
        f.Q.value = q;
        g.gain.setValueAtTime(vol, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        s.connect(f);
        f.connect(g);
        g.connect(out);
        s.start(t, Math.random()*0.5);
        s.stop(t + dur + 0.05);
    }

    // Shortcuts for the effects, which start now (plus an optional delay).
    function tone (type, f0, f1, dur, vol, delay) {
        osc(fxOut, ctx.currentTime + (delay || 0), type, f0, f1, dur, vol);
    }
    function noise (filterType, freq, q, dur, vol, delay) {
        noiseAt(fxOut, ctx.currentTime + (delay || 0), filterType, freq, q, dur, vol);
    }


    // *****************************************************************
    // Effects
    // *****************************************************************

    var sounds = {
        // A Beatrix lost life points.
        hit: function () {
            tone("sine", 140, 50, 0.18, 0.6);
            noise("lowpass", 500, 0.7, 0.1, 0.25);
        },
        // A Beatrix took life from medicines.
        heal: function () {
            tone("sine", 520, 880, 0.18, 0.25);
            tone("sine", 780, 1170, 0.18, 0.15, 0.08);
        },
        // A Beatrix collected a weapon.
        weapon: function () {
            tone("triangle", 880, 880, 0.12, 0.3);
            tone("triangle", 1320, 1320, 0.25, 0.3, 0.09);
        },
        // A Beatrix killed one of her enemies: a sword "shing".
        enemy: function () {
            noise("highpass", 4000, 0.8, 0.35, 0.35);
            tone("sine", 2400, 1400, 0.45, 0.18);
            tone("sine", 3600, 2100, 0.35, 0.08, 0.02);
        },
        // A Beatrix died.
        death: function () {
            tone("sawtooth", 330, 70, 0.7, 0.18);
            tone("sine", 165, 40, 0.8, 0.35);
        },
        // End of the match: a short fanfare.
        win: function () {
            var notes = [523, 659, 784, 1047];
            for (var i = 0; i < notes.length; ++i)
                tone("triangle", notes[i], notes[i], i == notes.length - 1 ? 0.9 : 0.18, 0.3, 0.13*i);
            tone("sine", 262, 262, 1.2, 0.2, 0.39);
        },
        // Bill was killed: a gong.
        bill: function () {
            var parts = [110, 220, 331, 467, 588];
            for (var i = 0; i < parts.length; ++i)
                tone("sine", parts[i], parts[i]*0.98, 2.5 - 0.3*i, 0.35/(i + 1));
            noise("lowpass", 900, 0.5, 0.5, 0.3);
        }
    };


    // *****************************************************************
    // Interface
    // *****************************************************************

    return {
        isEnabled: function () { return enabled; },

        setEnabled: function (on) {
            enabled = on;
            try { window.localStorage.setItem("killbill_sound", on ? "on" : "off"); } catch (e) { }
            if (on) unlock();
        },

        unlock: unlock,

        play: function (name, intensity) {
            if (!enabled || !ctx || ctx.state != "running" || !sounds[name]) return;
            sounds[name](intensity || 1);
        }
    };
})();
