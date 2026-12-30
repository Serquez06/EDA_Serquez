// Kill Bill match viewer.
//
// Reads a match file (the output of ./Game), and shows it with an animated
// board, player panels, a timeline with the main events and a score chart.
// It only uses plain JavaScript, so it works by opening viewer.html directly
// in the browser.

"use strict";


// *********************************************************************
// Constants
// *********************************************************************

// Colors of the players, chosen from color-blind safe palettes (Okabe-Ito and
// Paul Tol) so that they can be told apart with any kind of color blindness.
var PLAYER_COLORS = ["#E69F00", "#228833", "#66CCEE", "#AA3377"];

var FLOOR_COLOR = "#252a34";
var WALL_COLOR  = "#6b7387";
var WALL_EDGE   = "#8a93a8";
var YELLOW      = "#FFD23F";
var RED         = "#E5383B";

// Enemy types in the order used by the game: ORen, Vernita, Budd, Elle.
var ENEMY_TYPES   = ["o", "v", "u", "e"];
var ENEMY_LETTERS = { o: "O", v: "V", u: "Bu", e: "E" };
var ENEMY_NAMES   = { o: "O-Ren", v: "Vernita", u: "Budd", e: "Elle" };

// Weapons in the order used by the game: Katana, Knife, Snake, Spoon, Book.
var WEAPON_LETTERS = ["K", "N", "S", "P", "Bk"];
var WEAPON_NAMES   = ["katana", "knife", "snake", "spoon", "book"];

// Milliseconds to wait before playing the match again in loop mode.
var LOOP_DELAY = 10000;

// Milliseconds before playing again when the countdown is shown.
var COUNTDOWN = 3000;

var EVENT_COLORS = { enemy: "#ff5d5d", weapon: "#9ad1ff", death: "#8b93a3", bill: YELLOW };

var SETTINGS = ["NUM_PLAYERS", "NUM_ROUNDS", "BOARD_ROWS", "BOARD_COLS",
                "NUM_INI_WARRIORS_PER_PLAYER", "NUM_MEDICINES", "MAX_LIFE",
                "MEDICINE_LIFE", "DAMAGE_NO_WEAPON", "DAMAGE_BEATRIX_COMBAT",
                "DAMAGE_BILL", "ROUNDS_TO_REVIVE", "VILLAINS_MOVE_PERIOD",
                "POINTS_FOR_KILLING_WARRIOR", "POINTS_FOR_KILLING_ENEMY",
                "POINTS_FOR_KILLING_BILL", "POINTS_PER_OWNED_CELL"];


// *********************************************************************
// State
// *********************************************************************

var data = null;            // The parsed match.

var view = {
    t: 0,                   // Current (fractional) round.
    playing: false,
    speed: 5,               // Rounds per second.
    anim: true,             // Smooth animation between rounds.
    highlight: -1,          // Highlighted player, or -1.
    zoom: 1,                // Zoom factor of the board.
    panX: 0,                // Pan of the board, in css pixels.
    panY: 0,
    shownRound: -1,         // Round currently shown in the panels.
    lastTime: 0,
    lastSoundTime: 0,
    mouse: null,            // Last mouse position on the board, or null.
    endTime: 0,             // Time when the last round was reached, or 0.
    loop: true,             // Play the match again when it ends.
    loopAt: 0,              // Time when the match will be played again, or 0.
    countdown: 0,           // Milliseconds left of the replay countdown, or 0 if not shown.
    drawnCountdown: 0,      // Countdown when the board was last drawn.
    drawnKey: ""            // Description of what was last drawn (see frame).
};

var dom = { };              // Cached DOM elements.
var cellColors = null;      // Precomputed cell colors: normal and dimmed.


// *********************************************************************
// Utilities
// *********************************************************************

function $ (id) { return document.getElementById(id); }

function clamp (x, a, b) { return Math.max(a, Math.min(b, x)); }

function smooth (f) { return f*f*(3 - 2*f); }

function getURLParameter (name) {
    var a = (new RegExp(name + "=" + "(.+?)(&|$)").exec(location.search) || [null, null])[1];
    return a == null ? null : decodeURI(a);
}

// Mixes two "#rrggbb" colors: w = 0 gives a, w = 1 gives b.
function mix (a, b, w) {
    var pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
    var r = Math.round(((pa >> 16) & 255)*(1 - w) + ((pb >> 16) & 255)*w);
    var g = Math.round(((pa >>  8) & 255)*(1 - w) + ((pb >>  8) & 255)*w);
    var bl = Math.round((pa & 255)*(1 - w) + (pb & 255)*w);
    return "#" + ((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1);
}

function escapeHTML (s) {
    return String(s).replace(/[&<>"']/g, function (c) {
        return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c];
    });
}

// SVG elements do not have the "hidden" property of HTML elements: use the attribute.
function showIcon (id, visible) {
    if (visible) $(id).removeAttribute("hidden");
    else $(id).setAttribute("hidden", "");
}

function showScreen (id) {
    ["inputdiv", "loadingdiv", "errordiv", "gamediv"].forEach(function (s) { $(s).hidden = (s != id); });
}

function fail (msg) {
    $("errormsg").textContent = msg;
    showScreen("errordiv");
}


// *********************************************************************
// Parsing
// *********************************************************************

function parseMatch (text) {
    var t = text.trim().split(/\s+/);
    var p = 0;

    function next () {
        if (p >= t.length) throw new Error("Unexpected end of file.");
        return t[p++];
    }
    function int () { return parseInt(next(), 10); }
    function expect (tok) {
        var x = next();
        if (x != tok) throw new Error("Expected '" + tok + "' but found '" + x + "' (token " + p + ").");
    }

    var d = { };
    d.secgame = (next() == "SecGame");
    expect("Seed");
    d.seed = int();
    if (next() != "KillBill") throw new Error("This is not a Kill Bill match file.");
    d.version = next();

    d.settings = { };
    for (var k = 0; k < SETTINGS.length; ++k) {
        expect(SETTINGS[k]);
        d.settings[SETTINGS[k]] = int();
    }
    d.nb_players = d.settings.NUM_PLAYERS;
    d.nb_rounds  = d.settings.NUM_ROUNDS;
    d.rows       = d.settings.BOARD_ROWS;
    d.cols       = d.settings.BOARD_COLS;
    d.max_life   = d.settings.MAX_LIFE;

    expect("names");
    d.names = [];
    for (var i = 0; i < d.nb_players; ++i) d.names.push(next());

    d.rounds = [];
    for (var round = 0; round <= d.nb_rounds; ++round) {
        var r = { };

        // Grid.
        next(); next(); // The two lines of column labels.
        r.grid = [];
        for (var i = 0; i < d.rows; ++i) {
            if (int() != i) throw new Error("Wrong row label in round " + round + ".");
            r.grid.push(next());
        }

        // Units.
        expect("units");
        var nb_units = int();
        ["type", "id", "player", "row", "column", "alive", "life", "revive", "weapons", "killed"].forEach(expect);
        r.units = [];
        for (var i = 0; i < nb_units; ++i) {
            var u = {
                type: next(), id: int(), player: int(), i: int(), j: int(), alive: int() == 1,
                life: int(), revive: int(), weapons: next(), killed: next()
            };
            r.units[u.id] = u;
        }

        // Medicines.
        expect("medicines");
        var nm = int();
        expect("row"); expect("column");
        r.medicines = [];
        for (var i = 0; i < nm; ++i) r.medicines.push({ i: int(), j: int() });

        // Weapons.
        expect("weapons");
        var nw = int();
        expect("type"); expect("player"); expect("row"); expect("column");
        r.weapons = [];
        for (var i = 0; i < nw; ++i) r.weapons.push({ type: int(), player: int(), i: int(), j: int() });

        expect("round");
        if (int() != round) throw new Error("Wrong round number " + round + ".");

        expect("score");
        r.score = [];
        for (var i = 0; i < d.nb_players; ++i) r.score.push(int());

        expect("killed");
        r.killed = [];
        for (var i = 0; i < d.nb_players; ++i) r.killed.push(int());

        expect("bill_killer");
        r.bill_killer = int();

        expect("status");
        r.cpu = [];
        for (var i = 0; i < d.nb_players; ++i) r.cpu.push(parseFloat(next()));

        if (round != d.nb_rounds) {
            expect("commands");
            var nc = int();
            for (var i = 0; i < nc; ++i) { next(); next(); next(); }
        }

        d.rounds.push(r);
    }

    analyze(d);
    return d;
}


// Returns a map from cell index to unit id for round r (built lazily).
function unitAt (r) {
    if (!r.at) {
        r.at = { };
        r.units.forEach(function (u) { if (u.alive) r.at[u.i*data.cols + u.j] = u.id; });
    }
    return r.at;
}


// Detects what happened in each round by comparing consecutive states.
// d.trans[r] describes what happened during round r (from state r to r + 1).
function analyze (d) {
    d.events = [];
    d.trans = [];
    var names = d.names;

    for (var r = 0; r < d.nb_rounds; ++r) {
        var A = d.rounds[r], B = d.rounds[r + 1];
        var tr = { effects: [], sounds: { } };

        function event (type, pl, text, i, j) {
            d.events.push({ round: r + 1, type: type, player: pl, text: text, i: i, j: j });
        }

        for (var id = 0; id < A.units.length; ++id) {
            var a = A.units[id], b = B.units[id];
            if (!a || !b) continue;

            if (a.type == "w") {
                if (a.alive && b.alive && Math.abs(a.i - b.i) + Math.abs(a.j - b.j) > 1)
                    tr.effects.push({ kind: "wdeath", i: a.i, j: a.j, player: a.player });
            }
            else if (a.type == "b") {
                var nm = names[a.player];
                if (a.alive && !b.alive) {
                    tr.effects.push({ kind: "bdeath", i: a.i, j: a.j, player: a.player });
                    tr.sounds.death = 1;
                    event("death", a.player, "Beatrix of " + nm + " died", a.i, a.j);
                }
                else if (!a.alive && b.alive) {
                    tr.effects.push({ kind: "revive", i: b.i, j: b.j, player: b.player });
                }
                else if (a.alive && b.alive) {
                    if (b.life < a.life) {
                        tr.effects.push({ kind: "hit", i: b.i, j: b.j, player: b.player });
                        tr.sounds.hit = 1;
                    }
                    else if (b.life > a.life) {
                        tr.effects.push({ kind: "heal", i: b.i, j: b.j, player: b.player });
                        tr.sounds.heal = 1;
                    }
                }
                for (var w = 0; w < 5; ++w)
                    if (a.weapons[w] == "0" && b.weapons[w] == "1") {
                        tr.effects.push({ kind: "weapon", i: b.i, j: b.j, player: b.player });
                        tr.sounds.weapon = 1;
                        event("weapon", a.player, nm + " got the " + WEAPON_NAMES[w], b.i, b.j);
                    }
            }
            else if (a.type == "k") {
                if (a.alive && !b.alive) {
                    tr.effects.push({ kind: "bill", i: a.i, j: a.j, player: B.bill_killer });
                    tr.sounds.bill = 1;
                    event("bill", B.bill_killer, names[B.bill_killer] + " killed Bill!", a.i, a.j);
                }
            }
            else if (a.alive && !b.alive) { // One of the four enemies.
                tr.effects.push({ kind: "enemy", i: a.i, j: a.j, player: a.player });
                tr.sounds.enemy = 1;
                event("enemy", a.player, names[a.player] + " killed " + ENEMY_NAMES[a.type], a.i, a.j);
            }
        }
        d.trans.push(tr);
    }

}


// *********************************************************************
// Board drawing
// *********************************************************************

function computeCellColors () {
    cellColors = { normal: { }, dim: { } };
    cellColors.normal["."] = FLOOR_COLOR;
    cellColors.dim["."]    = FLOOR_COLOR;
    cellColors.normal["W"] = WALL_COLOR;
    cellColors.dim["W"]    = mix(WALL_COLOR, FLOOR_COLOR, 0.4);
    for (var pl = 0; pl < 4; ++pl) {
        cellColors.normal[String(pl)] = mix(FLOOR_COLOR, PLAYER_COLORS[pl], 0.35);
        cellColors.dim[String(pl)]    = mix(FLOOR_COLOR, PLAYER_COLORS[pl], 0.08);
    }
}


// Geometry of the board on the canvas (in css pixels).
function boardGeometry () {
    var W = dom.board.clientWidth, H = dom.board.clientHeight;
    var margin = 10;
    var base = Math.min((W - 2*margin)/data.cols, (H - 2*margin)/data.rows);
    var tile = base*view.zoom;
    var ox = (W - tile*data.cols)/2 + view.panX;
    var oy = (H - tile*data.rows)/2 + view.panY;
    return { W: W, H: H, tile: tile, ox: ox, oy: oy };
}


function resizeCanvas (canvas) {
    var dpr = window.devicePixelRatio || 1;
    var w = Math.round(canvas.clientWidth*dpr), h = Math.round(canvas.clientHeight*dpr);
    if (canvas.width != w || canvas.height != h) { canvas.width = w; canvas.height = h; }
    var c = canvas.getContext("2d");
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    return c;
}


function drawBoard () {
    var c = resizeCanvas(dom.board);
    var g = boardGeometry();
    var T = g.tile;
    c.clearRect(0, 0, g.W, g.H);

    var t = view.anim ? view.t : Math.round(view.t);
    var r0 = Math.floor(t);
    var f  = t - r0;
    if (r0 >= data.nb_rounds) { r0 = data.nb_rounds; f = 0; }
    var A = data.rounds[r0];
    var B = data.rounds[Math.min(r0 + 1, data.nb_rounds)];
    var S = (f < 0.5) ? A : B;   // State used for cells, medicines and weapons.
    var hl = view.highlight;

    // Visible cell range.
    var i0 = clamp(Math.floor(-g.oy/T), 0, data.rows - 1), i1 = clamp(Math.ceil((g.H - g.oy)/T), 0, data.rows);
    var j0 = clamp(Math.floor(-g.ox/T), 0, data.cols - 1), j1 = clamp(Math.ceil((g.W - g.ox)/T), 0, data.cols);

    // Cells.
    for (var i = i0; i < i1; ++i) {
        var row = S.grid[i];
        for (var j = j0; j < j1; ++j) {
            var ch = row[j];
            var dim = (hl >= 0 && ch != "W" && ch != "." && ch != String(hl));
            c.fillStyle = (dim ? cellColors.dim : cellColors.normal)[ch] || FLOOR_COLOR;
            c.fillRect(g.ox + j*T, g.oy + i*T, T + 0.5, T + 0.5);
        }
    }

    // Walls: lighter top edge, for a bit of relief.
    if (T >= 6) {
        c.fillStyle = WALL_EDGE;
        for (var i = i0; i < i1; ++i)
            for (var j = j0; j < j1; ++j)
                if (S.grid[i][j] == "W" && (i == 0 || S.grid[i - 1][j] != "W"))
                    c.fillRect(g.ox + j*T, g.oy + i*T, T + 0.5, Math.max(1, T*0.18));
    }

    // Grid lines.
    if (T >= 9) {
        c.strokeStyle = "rgba(255,255,255,0.045)";
        c.lineWidth = 1;
        c.beginPath();
        for (var i = i0; i <= i1; ++i) { c.moveTo(g.ox + j0*T, g.oy + i*T + 0.5); c.lineTo(g.ox + j1*T, g.oy + i*T + 0.5); }
        for (var j = j0; j <= j1; ++j) { c.moveTo(g.ox + j*T + 0.5, g.oy + i0*T); c.lineTo(g.ox + j*T + 0.5, g.oy + i1*T); }
        c.stroke();
    }

    // Medicines and weapons.
    S.medicines.forEach(function (m) { drawMedicine(c, g.ox + (m.j + 0.5)*T, g.oy + (m.i + 0.5)*T, T, 1); });
    S.weapons.forEach(function (w) {
        var a = (hl >= 0 && w.player != hl) ? 0.25 : 1;
        drawWeapon(c, g.ox + (w.j + 0.5)*T, g.oy + (w.i + 0.5)*T, T, w.type, w.player, a);
    });

    // Units: warriors first, then villains, then Beatrix (on top).
    var order = ["w", "o", "v", "u", "e", "k", "b"];
    order.forEach(function (type) {
        for (var id = 0; id < A.units.length; ++id) {
            var a = A.units[id];
            if (a.type != type) continue;
            var b = B.units[id];
            var pos = unitPosition(a, b, f);
            if (!pos) continue;
            var x = g.ox + (pos.j + 0.5)*T, y = g.oy + (pos.i + 0.5)*T;
            var alpha = pos.alpha;
            if (hl >= 0 && a.type != "k" && a.player != hl) alpha *= 0.25;
            var u = (f < 0.5) ? a : b;
            drawUnit(c, x, y, T, u, alpha);
        }
    });

    // Effects.
    drawEffects(c, g, t);

    // Winner, at the end of the match.
    if (view.endTime) drawWinner(c, g);

    // Hovered cell.
    if (view.mouse) {
        var cell = cellAt(view.mouse.x, view.mouse.y, g);
        if (cell) {
            c.strokeStyle = "rgba(255,255,255,0.8)";
            c.lineWidth = 1.5;
            c.strokeRect(g.ox + cell.j*T + 0.75, g.oy + cell.i*T + 0.75, T - 1.5, T - 1.5);
        }
    }
}


// Interpolated position (and opacity) of a unit at fraction f between states a and b.
function unitPosition (a, b, f) {
    if (!b || f == 0) return a.alive ? { i: a.i, j: a.j, alpha: 1 } : null;
    if (a.alive && b.alive) {
        var dist = Math.abs(a.i - b.i) + Math.abs(a.j - b.j);
        if (dist <= 1) {
            var s = smooth(f);
            return { i: a.i + (b.i - a.i)*s, j: a.j + (b.j - a.j)*s, alpha: 1 };
        }
        // Died and reappeared somewhere else.
        if (f < 0.5) return { i: a.i, j: a.j, alpha: 1 - 2*f };
        return { i: b.i, j: b.j, alpha: 2*f - 1 };
    }
    if (a.alive) return { i: a.i, j: a.j, alpha: 1 - f };
    if (b.alive) return { i: b.i, j: b.j, alpha: f };
    return null;
}


function drawUnit (c, x, y, T, u, alpha) {
    c.save();
    c.globalAlpha = alpha;
    switch (u.type) {
    case "w": drawWarrior(c, x, y, T, u.player); break;
    case "b": drawBeatrix(c, x, y, T, u.player, u.life/data.max_life); break;
    case "k": drawBill(c, x, y, T); break;
    default:  drawEnemy(c, x, y, T, u.type, u.player); break;
    }
    c.restore();
}


function circle (c, x, y, r) {
    c.beginPath();
    c.arc(x, y, Math.max(0.5, r), 0, 2*Math.PI);
}


function roundRect (c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
}


function label (c, text, x, y, size, color) {
    if (size < 4.5) return;
    c.fillStyle = color;
    c.font = "800 " + Math.round(size) + "px system-ui, sans-serif";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(text, x, y + size*0.05);
}


function drawWarrior (c, x, y, T, pl) {
    circle(c, x, y, T*0.32);
    c.fillStyle = PLAYER_COLORS[pl];
    c.fill();
    c.lineWidth = Math.max(1, T*0.08);
    c.strokeStyle = "rgba(255,255,255,0.85)";
    c.stroke();
}


// Beatrix: yellow tracksuit with a black stripe, ring of her player and a life arc.
function drawBeatrix (c, x, y, T, pl, lifeFrac) {
    var R = T*0.62;
    c.save();
    c.shadowColor = "rgba(0,0,0,0.6)";
    c.shadowBlur = T*0.4;
    circle(c, x, y, R);
    c.fillStyle = YELLOW;
    c.fill();
    c.restore();

    c.save();
    circle(c, x, y, R);
    c.clip();
    c.fillStyle = "#111";
    c.fillRect(x - R*0.16, y - R, R*0.32, 2*R);
    c.restore();

    circle(c, x, y, R);
    c.lineWidth = Math.max(1.5, T*0.16);
    c.strokeStyle = PLAYER_COLORS[pl];
    c.stroke();

    // Life arc.
    if (T >= 8) {
        c.beginPath();
        c.arc(x, y, R + T*0.2, -Math.PI/2, -Math.PI/2 + 2*Math.PI*clamp(lifeFrac, 0, 1));
        c.lineWidth = Math.max(1, T*0.1);
        c.strokeStyle = lifeFrac > 0.5 ? "#4ade80" : lifeFrac > 0.25 ? "#facc15" : "#f87171";
        c.stroke();
    }
}


function drawEnemy (c, x, y, T, type, pl) {
    var s = T*1.08;
    roundRect(c, x - s/2, y - s/2, s, s, T*0.2);
    c.fillStyle = "#14161b";
    c.fill();
    c.lineWidth = Math.max(1.5, T*0.14);
    c.strokeStyle = PLAYER_COLORS[pl];
    c.stroke();
    var l = ENEMY_LETTERS[type];
    label(c, l, x, y, T*(l.length > 1 ? 0.5 : 0.66), "#fff");
}


function drawBill (c, x, y, T) {
    var R = T*0.8;
    c.save();
    c.shadowColor = "rgba(229,56,59,0.8)";
    c.shadowBlur = T*0.8;
    circle(c, x, y, R);
    var gr = c.createRadialGradient(x - R*0.3, y - R*0.3, R*0.1, x, y, R);
    gr.addColorStop(0, "#ff6b6b");
    gr.addColorStop(1, "#a4161a");
    c.fillStyle = gr;
    c.fill();
    c.restore();
    circle(c, x, y, R);
    c.lineWidth = Math.max(1.5, T*0.12);
    c.strokeStyle = YELLOW;
    c.stroke();
    label(c, "BILL", x, y, T*0.42, "#fff");
}


// Each weapon has its own icon, drawn with the color of its player and a dark
// halo so that it can be seen on any cell. Shapes are defined in [-1, 1]^2.
function drawWeapon (c, x, y, T, type, pl, alpha) {
    var s = T*0.6;
    var color = PLAYER_COLORS[pl];
    var halo = "rgba(0,0,0,0.85)";
    var hw = Math.max(1.5, T*0.12);   // Extra width of the halo.
    c.save();
    c.globalAlpha = alpha;
    c.translate(x, y);
    c.scale(s, s);
    c.lineCap = "round";
    c.lineJoin = "round";

    // Strokes the current path twice: dark halo and then the color.
    function line (w) {
        c.lineWidth = (w*T + hw)/s; c.strokeStyle = halo; c.stroke();
        c.lineWidth = w*T/s;        c.strokeStyle = color; c.stroke();
    }
    // Fills the current path with an outline.
    function shape () {
        c.lineWidth = hw/s; c.strokeStyle = halo; c.stroke();
        c.fillStyle = color; c.fill();
    }

    switch (type) {
    case 0: // Katana (diagonal, /): long curved blade, wide guard and handle.
        c.beginPath(); c.moveTo(-0.4, 0.4); c.quadraticCurveTo(0.4, 0.0, 0.92, -0.92); line(0.15);
        c.beginPath(); c.moveTo(-0.95, 0.95); c.lineTo(-0.5, 0.5); line(0.2);
        c.beginPath(); c.moveTo(-0.78, 0.22); c.lineTo(-0.22, 0.78); line(0.14);
        break;
    case 1: // Knife (vertical): wide triangular blade pointing up and thick handle.
        c.beginPath(); c.moveTo(-0.38, 0.15); c.lineTo(0.05, -0.95); c.lineTo(0.38, 0.15); c.closePath(); shape();
        c.beginPath(); c.moveTo(0, 0.35); c.lineTo(0, 0.9); line(0.24);
        c.beginPath(); c.moveTo(-0.45, 0.22); c.lineTo(0.45, 0.22); line(0.1);
        break;
    case 2: // Snake: wavy body and head.
        c.beginPath();
        c.moveTo(-0.9, 0.55);
        c.bezierCurveTo(-0.5, -0.35, -0.15, 0.95, 0.25, 0.05);
        c.bezierCurveTo(0.4, -0.3, 0.55, -0.45, 0.7, -0.5);
        line(0.15);
        c.beginPath(); c.ellipse(0.72, -0.52, 0.24, 0.17, -0.5, 0, 2*Math.PI); shape();
        break;
    case 3: // Spoon (diagonal, \): big oval bowl and thin handle.
        c.beginPath(); c.moveTo(-0.1, -0.1); c.lineTo(0.88, 0.88); line(0.12);
        c.beginPath(); c.ellipse(-0.4, -0.4, 0.55, 0.36, Math.PI/4, 0, 2*Math.PI); shape();
        break;
    case 4: // Book: cover, spine and pages.
        c.beginPath(); c.rect(-0.65, -0.8, 1.3, 1.6); shape();
        c.fillStyle = "rgba(0,0,0,0.45)";
        c.fillRect(-0.65, -0.8, 0.28, 1.6);
        c.fillStyle = "#f3f4f6";
        c.fillRect(0.38, -0.68, 0.16, 1.36);
        break;
    }
    c.restore();
}


function drawMedicine (c, x, y, T, alpha) {
    var s = T*0.62, w = s*0.36;
    c.save();
    c.globalAlpha = alpha;
    c.fillStyle = "#fff";
    c.fillRect(x - s/2 - 1, y - w/2 - 1, s + 2, w + 2);
    c.fillRect(x - w/2 - 1, y - s/2 - 1, w + 2, s + 2);
    c.fillStyle = "#ef4444";
    c.fillRect(x - s/2, y - w/2, s, w);
    c.fillRect(x - w/2, y - s/2, w, s);
    c.restore();
}


// Effects of what happened during round r start at t = r + 0.35. Most of them
// last 1.25 rounds, but the points for killing an enemy or Bill stay on screen
// for a few seconds, whatever the speed.
var FAST_EFFECT = 1.25;
var TEXT_SECONDS = { enemy: 2, bill: 3 };

function drawEffects (c, g, t) {
    var T = g.tile;
    var longest = Math.max(FAST_EFFECT, TEXT_SECONDS.bill*view.speed);
    var texts = [];
    for (var r = Math.floor(t - 0.35 - longest); r <= Math.floor(t); ++r) {
        if (r < 0 || r >= data.nb_rounds) continue;
        var elapsed = t - (r + 0.35);
        if (elapsed < 0) continue;
        var p = elapsed/FAST_EFFECT;
        data.trans[r].effects.forEach(function (e) {
            var x = g.ox + (e.j + 0.5)*T, y = g.oy + (e.i + 0.5)*T;
            if (p <= 1) drawEffect(c, e, x, y, T, p);
            if (TEXT_SECONDS[e.kind]) {
                var pt = elapsed/Math.max(FAST_EFFECT, TEXT_SECONDS[e.kind]*view.speed);
                if (pt <= 1) texts.push({ e: e, x: x, y: y, p: pt });
            }
        });
    }
    // Points on top of everything else.
    texts.forEach(function (it) {
        if (it.e.kind == "bill")
            bigText(c, g, "+" + data.settings.POINTS_FOR_KILLING_BILL, it.x, it.y, T, it.p, YELLOW, 38);
        else
            bigText(c, g, "+" + data.settings.POINTS_FOR_KILLING_ENEMY, it.x, it.y, T, it.p, "#ff6b6b", 28);
    });
}


// Big floating text with a dark outline: pops in, rises slowly and fades out at the end.
function bigText (c, g, text, x, y, T, p, color, size) {
    var pop = p < 0.06 ? 0.6 + 0.4*p/0.06 : 1;
    var alpha = p < 0.75 ? 1 : (1 - p)/0.25;
    var px = Math.round(size*pop);
    var ty = y - T*0.7 - 10 - 30*p;
    x = clamp(x, px*1.6, g.W - px*1.6);
    ty = Math.max(px*0.7, ty);
    c.save();
    c.globalAlpha = clamp(alpha, 0, 1);
    c.font = "900 " + px + "px system-ui, sans-serif";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.lineJoin = "round";
    c.lineWidth = Math.max(3, px*0.2);
    c.strokeStyle = "rgba(0,0,0,0.9)";
    c.strokeText(text, x, ty);
    c.fillStyle = color;
    c.fillText(text, x, ty);
    c.restore();
}


function ring (c, x, y, r, width, color, alpha) {
    c.save();
    c.globalAlpha = clamp(alpha, 0, 1);
    circle(c, x, y, r);
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke();
    c.restore();
}


function floatText (c, text, x, y, T, p, color) {
    c.save();
    c.globalAlpha = clamp(1.4 - p*1.4, 0, 1);
    c.shadowColor = "rgba(0,0,0,0.9)";
    c.shadowBlur = 4;
    label(c, text, x, y - T*(0.8 + 1.5*p), Math.max(15, T*0.9), color);
    c.restore();
}


function drawEffect (c, e, x, y, T, p) {
    var q = 1 - p;
    switch (e.kind) {
    case "wdeath":
        ring(c, x, y, T*(0.2 + 0.6*p), Math.max(1, T*0.12*q), "#ffffff", q*0.8);
        break;
    case "hit":
        ring(c, x, y, T*(0.7 + 0.6*p), Math.max(1.5, T*0.2*q), "#ff3b3b", q);
        break;
    case "heal":
        ring(c, x, y, T*(0.7 + 0.5*p), Math.max(1, T*0.12*q), "#4ade80", q);
        floatText(c, "+", x, y, T, p, "#4ade80");
        break;
    case "weapon":
        for (var k = 0; k < 8; ++k) {
            var a = k*Math.PI/4 + p;
            var d = T*(0.6 + 1.2*p);
            circle(c, x + Math.cos(a)*d, y + Math.sin(a)*d, Math.max(1, T*0.12*q));
            c.fillStyle = "rgba(154,209,255," + q + ")";
            c.fill();
        }
        break;
    case "enemy":
        ring(c, x, y, T*(0.6 + 2.2*p), Math.max(2, T*0.3*q), "#ff5d5d", q);
        ring(c, x, y, T*(0.3 + 1.2*p), Math.max(1, T*0.15*q), "#ffffff", q);
        break;
    case "bill":
        ring(c, x, y, T*(1 + 5*p), Math.max(2, T*0.5*q), YELLOW, q);
        ring(c, x, y, T*(0.5 + 3*p), Math.max(2, T*0.3*q), RED, q);
        break;
    case "bdeath":
        ring(c, x, y, T*(0.6 + 1.8*p), Math.max(2, T*0.3*q), "#9ca3af", q);
        floatText(c, "☠", x, y, T, p, "#e5e7eb");
        break;
    case "revive":
        ring(c, x, y, T*(2.2 - 1.6*p), Math.max(1.5, T*0.15), YELLOW, q);
        break;
    }
}


// Banner with the winner (or winners) centered on the board.
function drawWinner (c, g) {
    var last = data.rounds[data.nb_rounds];
    var best = Math.max.apply(null, last.score);
    var winners = [];
    for (var pl = 0; pl < data.nb_players; ++pl) if (last.score[pl] == best) winners.push(pl);

    // Parts of the main line, with their colors.
    var parts;
    if (winners.length == 1) parts = [[data.names[winners[0]], PLAYER_COLORS[winners[0]]], [" wins!", YELLOW]];
    else if (winners.length == 2)
        parts = [[data.names[winners[0]], PLAYER_COLORS[winners[0]]], [" and ", "#fff"],
                 [data.names[winners[1]], PLAYER_COLORS[winners[1]]], [" win!", YELLOW]];
    else parts = [["Draw!", YELLOW]];
    var sub = best + " points";

    var a = (performance.now() - view.endTime)/1000;   // Seconds since the end was reached.
    var appear = clamp(a/0.35, 0, 1);
    var pop = appear < 1 ? 0.5 + 0.6*smooth(appear) : 1.1 - 0.1*clamp((a - 0.35)/0.25, 0, 1);

    var bw = g.tile*data.cols, bh = g.tile*data.rows;
    var cx = g.ox + bw/2, cy = g.oy + bh/2;

    // Dim the board.
    c.save();
    c.globalAlpha = 0.55*appear;
    c.fillStyle = "#000";
    c.fillRect(Math.max(0, g.ox), Math.max(0, g.oy), Math.min(g.W, bw), Math.min(g.H, bh));
    c.restore();

    // Font size such that the line fits in 90% of the visible board.
    var text = parts.map(function (p) { return p[0]; }).join("");
    c.font = "900 100px system-ui, sans-serif";
    var w100 = c.measureText(text).width;
    var px = Math.min(96, 100*0.9*Math.min(g.W, bw)/w100)*pop;
    cx = clamp(cx, 0, g.W);
    cy = clamp(cy, 0, g.H);

    c.save();
    c.globalAlpha = appear;
    c.font = "900 " + px + "px system-ui, sans-serif";
    c.textBaseline = "middle";
    c.textAlign = "left";
    c.lineJoin = "round";
    c.lineWidth = Math.max(4, px*0.14);
    c.strokeStyle = "rgba(0,0,0,0.95)";
    var x = cx - c.measureText(text).width/2;
    parts.forEach(function (p) {
        c.strokeText(p[0], x, cy);
        c.fillStyle = p[1];
        c.fillText(p[0], x, cy);
        x += c.measureText(p[0]).width;
    });

    var spx = Math.max(14, px*0.32);
    c.font = "800 " + spx + "px system-ui, sans-serif";
    c.textAlign = "center";
    c.lineWidth = Math.max(3, spx*0.18);
    c.strokeText(sub, cx, cy + px*0.75);
    c.fillStyle = "#fff";
    c.fillText(sub, cx, cy + px*0.75);

    // Countdown before playing the match again (loop mode). Each number pops in.
    if (view.countdown > 0) {
        var n = Math.ceil(view.countdown/1000);
        var f = (view.countdown % 1000)/1000 || 1;           // 1 when the number appears, 0 when it ends.
        var cpx = Math.max(16, px*0.42)*(1 + 0.35*clamp((f - 0.8)/0.2, 0, 1));
        var text = "Replay in " + n;
        c.font = "900 " + cpx + "px system-ui, sans-serif";
        c.lineWidth = Math.max(3, cpx*0.18);
        c.strokeText(text, cx, cy + px*1.55);
        c.fillStyle = YELLOW;
        c.fillText(text, cx, cy + px*1.55);
    }
    c.restore();
}


function cellAt (mx, my, g) {
    var j = Math.floor((mx - g.ox)/g.tile), i = Math.floor((my - g.oy)/g.tile);
    if (i < 0 || j < 0 || i >= data.rows || j >= data.cols) return null;
    return { i: i, j: j };
}


// *********************************************************************
// Tooltip
// *********************************************************************

function unitDescription (u) {
    var nm = escapeHTML(data.names[u.player] || "");
    if (u.type == "w") return "Warrior of <b>" + nm + "</b> (id " + u.id + ")";
    if (u.type == "k") return "<b>Bill</b> (id " + u.id + ")";
    if (u.type == "b") {
        var s = "Beatrix of <b>" + nm + "</b> (id " + u.id + ")<br>Life: " + u.life + " / " + data.max_life;
        var ws = [];
        for (var w = 0; w < 5; ++w) if (u.weapons[w] == "1") ws.push(WEAPON_NAMES[w]);
        s += "<br>Weapons: " + (ws.length ? ws.join(", ") : "none");
        var ks = [];
        for (var k = 0; k < 4; ++k) if (u.killed[k] == "1") ks.push(ENEMY_NAMES[ENEMY_TYPES[k]]);
        s += "<br>Killed: " + (ks.length ? ks.join(", ") : "nobody");
        return s;
    }
    return "<b>" + ENEMY_NAMES[u.type] + "</b>, enemy of " + nm + " (id " + u.id + ")";
}


function updateTooltip () {
    var tip = dom.tooltip;
    if (!view.mouse || !data) { tip.hidden = true; return; }
    var g = boardGeometry();
    var cell = cellAt(view.mouse.x, view.mouse.y, g);
    if (!cell) { tip.hidden = true; return; }

    var r = data.rounds[clamp(Math.round(view.t), 0, data.nb_rounds)];
    var ch = r.grid[cell.i][cell.j];
    var lines = ["Cell (" + cell.i + ", " + cell.j + ")"];
    if (ch == "W") lines.push("Wall");
    else lines.push("Owner: " + (ch == "." ? "nobody" : "<b>" + escapeHTML(data.names[+ch]) + "</b>"));

    var id = unitAt(r)[cell.i*data.cols + cell.j];
    if (id !== undefined) lines.push(unitDescription(r.units[id]));
    r.medicines.forEach(function (m) { if (m.i == cell.i && m.j == cell.j) lines.push("Medicine"); });
    r.weapons.forEach(function (w) {
        if (w.i == cell.i && w.j == cell.j)
            lines.push("Weapon: " + WEAPON_NAMES[w.type] + " of <b>" + escapeHTML(data.names[w.player]) + "</b>");
    });

    tip.innerHTML = lines.join("<br>");
    tip.hidden = false;
    var x = view.mouse.x + 16, y = view.mouse.y + 16;
    var W = dom.wrap.clientWidth, H = dom.wrap.clientHeight;
    if (x + tip.offsetWidth > W - 4) x = view.mouse.x - tip.offsetWidth - 12;
    if (y + tip.offsetHeight > H - 4) y = view.mouse.y - tip.offsetHeight - 12;
    tip.style.left = Math.max(4, x) + "px";
    tip.style.top = Math.max(4, y) + "px";
}


// *********************************************************************
// Panels
// *********************************************************************

function buildPanels () {
    // Player cards.
    var html = "";
    for (var pl = 0; pl < data.nb_players; ++pl) {
        var chips = "";
        for (var w = 0; w < 5; ++w)
            chips += "<span class='chip wchip' id='w" + pl + "_" + w + "' title='" + WEAPON_NAMES[w] + "'><canvas></canvas></span>";
        var kills = "";
        for (var k = 0; k < 4; ++k)
            kills += "<span class='chip' id='k" + pl + "_" + k + "' title='" + ENEMY_NAMES[ENEMY_TYPES[k]] + "'>" + ENEMY_LETTERS[ENEMY_TYPES[k]] + "</span>";
        kills += "<span class='chip bill' id='kb" + pl + "' title='Bill'>Bill</span>";

        html +=
            "<div class='player' id='player" + pl + "' style='--pc:" + PLAYER_COLORS[pl] + "' title='Click to highlight (" + (pl + 1) + ")'>" +
            "<div class='player-head'><span class='player-name'>" + escapeHTML(data.names[pl]) + "</span>" +
            "<span class='player-score' id='score" + pl + "'>0</span></div>" +
            "<div class='row'><span class='label'>Life</span><div class='lifebar'><div id='lifebar" + pl + "'></div></div>" +
            "<span class='lifeval' id='life" + pl + "'></span></div>" +
            "<div class='row'><span class='label'>Weapons</span><div class='chips'>" + chips + "</div></div>" +
            "<div class='row'><span class='label'>Killed</span><div class='chips'>" + kills + "</div></div>" +
            "<div class='row'><span class='label'>Warriors</span><span class='muted'>killed&nbsp;</span><span class='stat' id='wk" + pl + "'>0</span></div>" +
            (data.secgame ? "<div class='row'><span class='label'>CPU</span><span class='stat' id='cpu" + pl + "'></span></div>" : "") +
            "</div>";
    }
    dom.players.innerHTML = html;

    // Weapon icons of the panels, the same ones as on the board.
    var dpr = window.devicePixelRatio || 1;
    for (var pl = 0; pl < data.nb_players; ++pl)
        for (var w = 0; w < 5; ++w) {
            var cv = $("w" + pl + "_" + w).firstChild;
            cv.width = 18*dpr; cv.height = 18*dpr;
            var c = cv.getContext("2d");
            c.setTransform(dpr, 0, 0, dpr, 0, 0);
            drawWeapon(c, 9, 9, 13, w, pl, 1);
        }
    for (var pl = 0; pl < data.nb_players; ++pl)
        (function (pl) { $("player" + pl).addEventListener("click", function () { toggleHighlight(pl); }); })(pl);

    $("round_total").textContent = "/ " + data.nb_rounds;
    buildLegend();
}


function updatePanels () {
    var round = clamp(Math.round(view.t), 0, data.nb_rounds);
    $("round").textContent = round;
    if (round == view.shownRound) return;
    view.shownRound = round;
    var r = data.rounds[round];

    for (var pl = 0; pl < data.nb_players; ++pl) {
        var b = r.units[pl];
        $("score" + pl).textContent = r.score[pl];
        var lb = $("lifebar" + pl);
        if (b.alive) {
            var fr = b.life/data.max_life;
            lb.style.width = (100*fr) + "%";
            lb.style.background = PLAYER_COLORS[pl];
            $("life" + pl).textContent = b.life + "/" + data.max_life;
        }
        else {
            lb.style.width = "0%";
            $("life" + pl).textContent = "dead (" + b.revive + ")";
        }
        for (var w = 0; w < 5; ++w) $("w" + pl + "_" + w).classList.toggle("on", b.weapons[w] == "1");
        for (var k = 0; k < 4; ++k) $("k" + pl + "_" + k).classList.toggle("dead", b.killed[k] == "1");
        $("kb" + pl).classList.toggle("dead", r.bill_killer == pl);
        $("wk" + pl).textContent = r.killed[pl];
        if (data.secgame) {
            var cpu = r.cpu[pl];
            $("cpu" + pl).textContent = cpu < 0 ? "out" : Math.round(cpu*100) + "%";
        }
    }

    // Ranking.
    var order = [];
    for (var pl = 0; pl < data.nb_players; ++pl) order.push(pl);
    order.sort(function (a, b) { return r.score[b] - r.score[a] || a - b; });
    dom.ranking.innerHTML = order.map(function (pl, k) {
        return "<li><span class='pos'>" + (k + 1) + "</span><span class='sw' style='background:" + PLAYER_COLORS[pl] + "'></span>" +
            "<span class='nm'>" + escapeHTML(data.names[pl]) + "</span><span class='sc'>" + r.score[pl] + "</span></li>";
    }).join("");

    // Events up to this round, the most recent first.
    var items = [];
    for (var k = data.events.length - 1; k >= 0; --k) {
        var e = data.events[k];
        if (e.round > round) continue;
        items.push("<li data-round='" + e.round + "'><span class='er'>" + e.round + "</span>" +
                   "<span class='ec' style='background:" + EVENT_COLORS[e.type] + "'></span>" +
                   "<span>" + escapeHTML(e.text) + "</span></li>");
        if (items.length >= 80) break;
    }
    dom.events.innerHTML = items.length ? items.join("") : "<li class='empty'>Nothing important yet.</li>";

    updateHighlightClasses();
}


function toggleHighlight (pl) {
    view.highlight = (view.highlight == pl) ? -1 : pl;
    updateHighlightClasses();
}


function updateHighlightClasses () {
    for (var pl = 0; pl < data.nb_players; ++pl) {
        var el = $("player" + pl);
        el.classList.toggle("sel", view.highlight == pl);
        el.classList.toggle("dim", view.highlight >= 0 && view.highlight != pl);
    }
}


function buildLegend () {
    var items = [
        ["Beatrix (ring: player, arc: life)", function (c, x, y, T) { drawBeatrix(c, x, y, T, 0, 0.8); }],
        ["Warrior", function (c, x, y, T) { drawWarrior(c, x, y, T, 1); }],
        ["Enemy (O-Ren, Vernita, Budd, Elle) of a player", function (c, x, y, T) { drawEnemy(c, x, y, T, "o", 2); }],
        ["Bill", function (c, x, y, T) { drawBill(c, x, y, T); }],
        ["Katana (to attack O-Ren), of the color of its player", function (c, x, y, T) { drawWeapon(c, x, y, T, 0, 3, 1); }],
        ["Knife (to attack Vernita)", function (c, x, y, T) { drawWeapon(c, x, y, T, 1, 3, 1); }],
        ["Snake (to attack Budd)", function (c, x, y, T) { drawWeapon(c, x, y, T, 2, 3, 1); }],
        ["Spoon (to attack Elle)", function (c, x, y, T) { drawWeapon(c, x, y, T, 3, 3, 1); }],
        ["Book (to attack Bill)", function (c, x, y, T) { drawWeapon(c, x, y, T, 4, 3, 1); }],
        ["Medicine", function (c, x, y, T) { drawMedicine(c, x, y, T, 1); }],
        ["Wall", function (c, x, y, T) { c.fillStyle = WALL_COLOR; c.fillRect(x - T/2, y - T/2, T, T); }],
        ["Cell owned by a player", function (c, x, y, T) { c.fillStyle = cellColors.normal["0"]; c.fillRect(x - T/2, y - T/2, T, T); }]
    ];
    var el = $("legend");
    el.innerHTML = "";
    items.forEach(function (it) {
        var cv = document.createElement("canvas");
        el.appendChild(cv);
        var sp = document.createElement("span");
        sp.textContent = it[0];
        el.appendChild(sp);
        cv.style.width = "30px"; cv.style.height = "30px";
        var dpr = window.devicePixelRatio || 1;
        cv.width = 30*dpr; cv.height = 30*dpr;
        var c = cv.getContext("2d");
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
        c.fillStyle = FLOOR_COLOR;
        c.fillRect(0, 0, 30, 30);
        it[1](c, 15, 15, 16);
    });
}


// *********************************************************************
// Timeline and score chart
// *********************************************************************

function drawTimeline () {
    var cv = dom.timeline;
    var c = resizeCanvas(cv);
    var W = cv.clientWidth, H = cv.clientHeight;
    var pad = 8;
    var x = function (round) { return pad + (W - 2*pad)*round/data.nb_rounds; };
    c.clearRect(0, 0, W, H);

    // Markers of the events already happened (future ones are not shown, to avoid spoilers).
    var cur = clamp(Math.round(view.t), 0, data.nb_rounds);
    data.events.forEach(function (e) {
        if (e.round > cur) return;
        var big = (e.type == "bill" || e.type == "enemy");
        c.fillStyle = EVENT_COLORS[e.type];
        c.fillRect(Math.round(x(e.round)) - 1, big ? 2 : 8, 2, big ? 18 : 12);
        c.fillStyle = PLAYER_COLORS[e.player] || "#fff";
        c.fillRect(Math.round(x(e.round)) - 2, 22, 4, 3);
    });

    // Track.
    var ty = 32;
    roundRect(c, pad, ty - 3, W - 2*pad, 6, 3);
    c.fillStyle = "#2a303b";
    c.fill();
    roundRect(c, pad, ty - 3, Math.max(6, x(view.t) - pad), 6, 3);
    c.fillStyle = YELLOW;
    c.fill();

    // Playhead.
    circle(c, x(view.t), ty, 7);
    c.fillStyle = "#fff";
    c.fill();
    c.lineWidth = 2;
    c.strokeStyle = YELLOW;
    c.stroke();
}


function drawChart () {
    var cv = dom.chart;
    var c = resizeCanvas(cv);
    var W = cv.clientWidth, H = cv.clientHeight;
    var padL = 4, padR = 4, padT = 6, padB = 6;
    var cur = clamp(Math.round(view.t), 0, data.nb_rounds);
    // The vertical scale only depends on the rounds already played, so that
    // the chart does not reveal the final scores.
    var top = 50;
    for (var r = 0; r <= cur; ++r)
        for (var pl = 0; pl < data.nb_players; ++pl) top = Math.max(top, data.rounds[r].score[pl]);
    top *= 1.15;
    var x = function (round) { return padL + (W - padL - padR)*round/data.nb_rounds; };
    var y = function (s) { return H - padB - (H - padT - padB)*s/top; };
    c.clearRect(0, 0, W, H);

    c.strokeStyle = "rgba(255,255,255,0.06)";
    c.lineWidth = 1;
    for (var k = 1; k <= 3; ++k) {
        c.beginPath();
        c.moveTo(padL, Math.round(y(top*k/4)) + 0.5);
        c.lineTo(W - padR, Math.round(y(top*k/4)) + 0.5);
        c.stroke();
    }

    for (var pl = 0; pl < data.nb_players; ++pl) {
        var faded = (view.highlight >= 0 && view.highlight != pl);
        c.strokeStyle = PLAYER_COLORS[pl];
        c.globalAlpha = faded ? 0.25 : 1;
        c.lineWidth = 2;
        c.beginPath();
        for (var r = 0; r <= cur; ++r) {
            var s = data.rounds[r].score[pl];
            if (r == 0) c.moveTo(x(r), y(s)); else c.lineTo(x(r), y(s));
        }
        c.stroke();
        c.globalAlpha = 1;
    }

    c.strokeStyle = "rgba(255,255,255,0.5)";
    c.setLineDash([3, 3]);
    c.beginPath();
    c.moveTo(Math.round(x(view.t)) + 0.5, padT);
    c.lineTo(Math.round(x(view.t)) + 0.5, H - padB);
    c.stroke();
    c.setLineDash([]);
}


// Converts an x coordinate on the timeline or chart into a round.
function roundFromX (canvas, clientX, pad) {
    var rect = canvas.getBoundingClientRect();
    var f = (clientX - rect.left - pad)/(rect.width - 2*pad);
    return clamp(Math.round(f*data.nb_rounds), 0, data.nb_rounds);
}


// *********************************************************************
// Playback
// *********************************************************************

function setPlaying (on) {
    if (on && view.t >= data.nb_rounds) view.t = 0;
    view.playing = on;
    view.loopAt = 0;
    showIcon("icon_play", !on);
    showIcon("icon_pause", on);
    $("btn_play").title = (on ? "Pause" : "Play") + " (Space)";
}


function seek (round) {
    view.t = clamp(round, 0, data.nb_rounds);
    view.loopAt = 0;
}


function step (delta) {
    setPlaying(false);
    seek(Math.round(view.t) + delta);
    if (delta == 1 && view.t >= 1) playSounds(view.t - 1);
}


function setSpeed (s) {
    view.speed = clamp(Math.round(s), 1, 40);
    dom.speed.value = view.speed;
    $("speed_label").textContent = view.speed + " r/s";
}


// Plays the sounds of what happened during round r.
function playSounds (r) {
    var tr = data.trans[r];
    if (!tr) return;
    var now = performance.now();
    var important = ["bill", "enemy", "death", "weapon"];
    var minor = ["hit", "heal"];
    var played = 0;
    important.forEach(function (s) { if (tr.sounds[s] && played < 2) { Sound.play(s); ++played; } });
    // Minor sounds would be noise at high speeds.
    if (now - view.lastSoundTime < 90) return;
    if (view.speed <= 15) {
        minor.forEach(function (s) { if (tr.sounds[s] && played < 2) { Sound.play(s); ++played; } });
    }
    view.lastSoundTime = now;
}


function frame (time) {
    var dt = view.lastTime ? Math.min(0.1, (time - view.lastTime)/1000) : 0;
    view.lastTime = time;

    if (view.playing) {
        var before = view.t;
        view.t = Math.min(data.nb_rounds, view.t + dt*view.speed);
        // Sounds of the rounds that have just been completed (at most the last two).
        var from = Math.max(Math.floor(before), Math.floor(view.t) - 2);
        for (var r = from; r < Math.floor(view.t); ++r) playSounds(r);
        if (view.t >= data.nb_rounds) {
            setPlaying(false);
            Sound.play("win");
            view.loopAt = time + LOOP_DELAY;
        }
    }

    // In loop mode, play the match again a while after it has ended.
    if (view.loopAt && time >= view.loopAt) {
        view.loopAt = 0;
        if (view.loop) setPlaying(true);
    }

    // Remember when the end was reached, for the animation of the winner banner.
    if (view.t >= data.nb_rounds) { if (!view.endTime) view.endTime = time; }
    else view.endTime = 0;

    // Redraw only when something that is shown has changed (or while the winner
    // banner appears), so that a paused viewer does not keep the CPU busy.
    var key = [view.t, view.zoom, view.panX, view.panY, view.highlight, view.anim, view.speed,
               view.mouse ? view.mouse.x + "," + view.mouse.y : "",
               dom.board.clientWidth, dom.board.clientHeight, dom.timeline.clientWidth,
               dom.chart.clientWidth, window.devicePixelRatio].join("|");
    var bannerAppearing = view.endTime && time - view.endTime < 700;
    var left = view.loopAt && view.loop ? view.loopAt - time : 0;
    view.countdown = (left > 0 && left <= COUNTDOWN) ? left : 0;
    if (key != view.drawnKey || bannerAppearing || view.countdown || view.drawnCountdown) {
        view.drawnCountdown = view.countdown;
        view.drawnKey = key;
        drawBoard();
        drawTimeline();
        drawChart();
        updatePanels();
        if (view.mouse) updateTooltip();
    }

    requestAnimationFrame(frame);
}


// *********************************************************************
// Interaction
// *********************************************************************

function setupInteraction () {
    $("btn_play").onclick  = function () { setPlaying(!view.playing); };
    $("btn_start").onclick = function () { setPlaying(false); seek(0); };
    $("btn_end").onclick   = function () { setPlaying(false); seek(data.nb_rounds); };
    $("btn_prev").onclick  = function () { step(-1); };
    $("btn_next").onclick  = function () { step(1); };
    $("btn_fit").onclick   = resetZoom;
    $("btn_help").onclick  = function () { $("help").hidden = false; };
    $("btn_help_close").onclick = function () { $("help").hidden = true; };
    $("help").addEventListener("click", function (e) { if (e.target == $("help")) $("help").hidden = true; });
    $("btn_anim").onclick  = toggleAnim;
    $("btn_loop").onclick  = toggleLoop;
    $("btn_sound").onclick = toggleSound;
    updateSoundButton();

    dom.speed.addEventListener("input", function () { setSpeed(+dom.speed.value); });

    // Timeline: click or drag.
    var dragTimeline = false;
    dom.timeline.addEventListener("pointerdown", function (e) {
        dragTimeline = true;
        dom.timeline.setPointerCapture(e.pointerId);
        seek(roundFromX(dom.timeline, e.clientX, 8));
    });
    dom.timeline.addEventListener("pointermove", function (e) { if (dragTimeline) seek(roundFromX(dom.timeline, e.clientX, 8)); });
    dom.timeline.addEventListener("pointerup", function () { dragTimeline = false; });

    dom.chart.addEventListener("click", function (e) { seek(roundFromX(dom.chart, e.clientX, 4)); });

    dom.events.addEventListener("click", function (e) {
        var li = e.target.closest("li[data-round]");
        if (li) { setPlaying(false); seek(+li.dataset.round); }
    });

    // Board: zoom with the wheel, pan by dragging, tooltip on hover.
    var drag = null;
    dom.board.addEventListener("wheel", function (e) {
        e.preventDefault();
        var rect = dom.board.getBoundingClientRect();
        var mx = e.clientX - rect.left, my = e.clientY - rect.top;
        var g = boardGeometry();
        var bx = (mx - g.ox)/g.tile, by = (my - g.oy)/g.tile; // Board coordinates under the mouse.
        view.zoom = clamp(view.zoom*Math.exp(-e.deltaY*0.0015), 1, 10);
        var g2 = boardGeometry();
        view.panX += mx - (g2.ox + bx*g2.tile);
        view.panY += my - (g2.oy + by*g2.tile);
        if (view.zoom == 1) { view.panX = 0; view.panY = 0; }
    }, { passive: false });

    dom.board.addEventListener("pointerdown", function (e) {
        drag = { x: e.clientX, y: e.clientY, px: view.panX, py: view.panY };
        dom.board.setPointerCapture(e.pointerId);
        dom.board.classList.add("dragging");
    });
    dom.board.addEventListener("pointermove", function (e) {
        var rect = dom.board.getBoundingClientRect();
        view.mouse = { x: e.clientX - rect.left, y: e.clientY - rect.top };
        if (drag && view.zoom > 1) {
            view.panX = drag.px + e.clientX - drag.x;
            view.panY = drag.py + e.clientY - drag.y;
        }
    });
    dom.board.addEventListener("pointerup", function () { drag = null; dom.board.classList.remove("dragging"); });
    dom.board.addEventListener("pointerleave", function () { view.mouse = null; dom.tooltip.hidden = true; });
    dom.board.addEventListener("dblclick", resetZoom);

    document.addEventListener("keydown", function (e) {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        var k = e.key;
        if (k == "Escape") { $("help").hidden = true; return; }
        if (k == " ") setPlaying(!view.playing);
        else if (k == "ArrowLeft" || k == "ArrowUp") step(-1);
        else if (k == "ArrowRight" || k == "ArrowDown") step(1);
        else if (k == "PageUp") step(-10);
        else if (k == "PageDown") step(10);
        else if (k == "Home") { setPlaying(false); seek(0); }
        else if (k == "End") { setPlaying(false); seek(data.nb_rounds); }
        else if (k == "+" || k == "=") setSpeed(view.speed + (view.speed < 10 ? 1 : 5));
        else if (k == "-" || k == "_") setSpeed(view.speed - (view.speed <= 10 ? 1 : 5));
        else if (k >= "1" && k <= "4") toggleHighlight(+k - 1);
        else if (k == "0") resetZoom();
        else if (k == "a" || k == "A") toggleAnim();
        else if (k == "l" || k == "L") toggleLoop();
        else if (k == "m" || k == "M") toggleSound();
        else if (k == "h" || k == "H" || k == "?") $("help").hidden = !$("help").hidden;
        else return;
        e.preventDefault();
    });
}


function resetZoom () {
    view.zoom = 1;
    view.panX = 0;
    view.panY = 0;
}


function toggleLoop () {
    view.loop = !view.loop;
    $("btn_loop").classList.toggle("off", !view.loop);
}


function toggleAnim () {
    view.anim = !view.anim;
    $("btn_anim").classList.toggle("off", !view.anim);
}


function toggleSound () {
    Sound.setEnabled(!Sound.isEnabled());
    updateSoundButton();
}


function updateSoundButton () {
    var on = Sound.isEnabled();
    showIcon("icon_sound_on", on);
    showIcon("icon_sound_off", !on);
    $("btn_sound").classList.toggle("off", !on);
}


// *********************************************************************
// Loading
// *********************************************************************

function startViewer (text) {
    showScreen("loadingdiv");
    // Let the browser show the loading screen before parsing.
    setTimeout(function () {
        try {
            data = parseMatch(text);
        }
        catch (err) {
            fail(err.message);
            return;
        }
        document.title = "Kill Bill — " + data.names.join(" vs ");
        showScreen("gamediv");
        dom = {
            board: $("board"), wrap: $("board_wrap"), tooltip: $("tooltip"), timeline: $("timeline"),
            chart: $("chart"), players: $("players"), ranking: $("ranking"), events: $("events"),
            speed: $("speed")
        };
        computeCellColors();
        buildPanels();
        setupInteraction();
        setSpeed(view.speed);
        setPlaying(true);
        requestAnimationFrame(frame);
    }, 30);
}


function loadURL (url) {
    showScreen("loadingdiv");
    var xhr = new XMLHttpRequest();
    xhr.onreadystatechange = function () {
        // Status is 0 when loading local files.
        if (xhr.readyState != 4) return;
        if ((xhr.status == 200 || xhr.status == 0) && xhr.responseText) startViewer(xhr.responseText);
        else fail("Could not load the match file " + url + ".");
    };
    try {
        xhr.open("GET", url, true);
        xhr.send();
    }
    catch (err) {
        fail("Could not load the match file " + url + " (" + err.message + ").");
    }
}


function loadLocalFile (file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () { startViewer(reader.result); };
    reader.onerror = function () { fail("Could not read the file."); };
    reader.readAsText(file);
}


function init () {
    // Audio can only start after a user gesture.
    document.addEventListener("pointerdown", Sound.unlock);
    document.addEventListener("keydown", Sound.unlock);

    // When run from Jutge.org, the match is given by the submission parameters.
    var game;
    if (getURLParameter("sub") != null) {
        var domain = window.location.protocol + "//" + window.location.host;
        if (getURLParameter("nbr") != null)
            game = domain + "/?cmd=lliuraments&sub=" + getURLParameter("sub") + "&nbr=" + getURLParameter("nbr") + "&download=partida";
        else
            game = domain + "/?cmd=partida&sub=" + getURLParameter("sub") + "&download=partida";
    }
    else game = getURLParameter("game");

    if (game) { loadURL(game); return; }

    // Otherwise, ask for a file.
    showScreen("inputdiv");
    $("file").addEventListener("change", function (e) { loadLocalFile(e.target.files[0]); });
    var dz = $("dropzone");
    dz.addEventListener("dragover", function (e) { e.preventDefault(); dz.classList.add("over"); });
    dz.addEventListener("dragleave", function () { dz.classList.remove("over"); });
    dz.addEventListener("drop", function (e) {
        e.preventDefault();
        dz.classList.remove("over");
        loadLocalFile(e.dataTransfer.files[0]);
    });
}


window.addEventListener("load", init);
