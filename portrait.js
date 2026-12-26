(function () {
    'use strict';

    var root = document.getElementById('portrait-maker');
    if (!root) return;

    var KEY = 'portraitMaker';
    var ART = '/images/portrait/';
    var W = 220, H = 250;   // size of the original art
    var SCALE = 3;          // the big canvas and the saved picture are 3x that

    // skin tones are finished drawings; the color here also tints the long ears to match
    var SKINS = [
        ['pale', 'Pale', '#ffd2b8'], ['peach', 'Peach', '#f5b58f'], ['ash-tan', 'Ash tan', '#dabc8c'],
        ['amber', 'Amber', '#d9af4a'], ['almond', 'Almond', '#d79155'], ['dark', 'Dark', '#883f1c'],
        ['very-dark', 'Very dark', '#3e161e']
    ];

    // crop: the part of the portrait a thumbnail shows, as x, y, size
    var PARTS = [
        { name: 'Skin', groups: [
            { key: 'skin', label: 'Skin tone', skins: true },
            { key: 'texture', label: 'Texture', crop: [35, 60, 155], options: [['none', 'Plain'], ['fur', 'Fur'], ['scales', 'Scales']] }
        ] },
        { name: 'Hair', groups: [
            { key: 'hair', label: 'Style', crop: [10, 28, 205], options: [['none', 'None'], ['minimal', 'Minimal'], ['fluffy', 'Fluffy'], ['minimal-ponytail', 'Ponytail'], ['ponytail-bangs', 'Ponytail and bangs']] },
            { key: 'hairColor', label: 'Color', colors: [['#ffffff', 'Snow'], ['#a9adb8', 'Silver'], ['#4a4652', 'Charcoal'], ['#6b4029', 'Brown'], ['#b5532a', 'Copper'], ['#e8c66a', 'Blond'], ['#e58fb1', 'Pink'], ['#8f79cf', 'Violet'], ['#5f9fd4', 'Blue'], ['#6fae7c', 'Green']] }
        ] },
        { name: 'Eyes', groups: [
            { key: 'eyes', label: 'Style', crop: [46, 104, 90], options: [['plain', 'Plain'], ['nightshine', 'Nightshine'], ['mirror', 'Mirror']] },
            { key: 'eyeColor', label: 'Color', note: 'Mirror eyes have no color of their own.', colors: [['#ffffff', 'White'], ['#8fd0f0', 'Ice'], ['#4f86d9', 'Blue'], ['#62b56b', 'Green'], ['#e2b93b', 'Gold'], ['#d9772f', 'Orange'], ['#a0653a', 'Brown'], ['#d14b4b', 'Red'], ['#a77be0', 'Violet']] }
        ] },
        { name: 'Face', groups: [
            { key: 'nose', label: 'Nose', crop: [66, 140, 50], options: [['button', 'Button'], ['flat', 'Flat'], ['small', 'Small']] },
            { key: 'mouth', label: 'Mouth', crop: [72, 162, 50], options: [['satisfied', 'Satisfied'], ['annoyed', 'Annoyed'], ['small-open', 'Small open']] }
        ] },
        { name: 'Ears', groups: [
            { key: 'animalEars', label: 'Animal ears', note: 'These match the hair color.', crop: [40, 14, 148], options: [['none', 'None'], ['cat', 'Cat'], ['raccoon', 'Raccoon']] },
            { key: 'longEars', label: 'Long ears', note: 'These match the skin.', crop: [5, 50, 200], options: [['none', 'None'], ['drooping', 'Drooping'], ['pointed', 'Pointed'], ['swept', 'Swept']] }
        ] },
        { name: 'Horns', groups: [
            { key: 'horns', label: 'Style', crop: [0, 0, 220], options: [['none', 'None'], ['antlers', 'Antlers'], ['bull', 'Bull'], ['ibex', 'Ibex'], ['ram', 'Ram'], ['spiral', 'Spiral']] },
            { key: 'hornColor', label: 'Color', colors: [['#ffffff', 'White'], ['#e6d3ad', 'Bone'], ['#b08a5e', 'Tan'], ['#7a5a45', 'Brown'], ['#6c6c78', 'Slate'], ['#c96f6f', 'Red'], ['#86b6d6', 'Ice']] }
        ] },
        { name: 'Backdrop', groups: [
            { key: 'backdrop', label: 'Color', colors: [['#bf9b60', 'Sand'], ['#f0f8ff', 'Snow'], ['#7f9fc0', 'Winter sky'], ['#2b3a55', 'Night'], ['#5f7d63', 'Forest'], ['#a86f7c', 'Rose'], ['#7d6b9e', 'Dusk'], ['#000000', 'Black']] }
        ] }
    ];

    // the starting portrait, also what "Start over" goes back to
    var DEFAULTS = {
        skin: 'peach', texture: 'none', hair: 'fluffy', hairColor: '#6b4029',
        eyes: 'plain', eyeColor: '#ffffff', nose: 'button', mouth: 'satisfied',
        animalEars: 'raccoon', longEars: 'none', horns: 'none', hornColor: '#ffffff',
        backdrop: '#bf9b60'
    };

    var canvas = document.getElementById('portrait-canvas');
    var tabs = document.getElementById('portrait-tabs');
    var panel = document.getElementById('portrait-options');
    var status = document.getElementById('portrait-status');

    var state = load();
    var current = 0;      // index of the open part
    var refreshers = [];  // redraw functions for the options on screen
    var images = {};      // file name -> promise of an image
    var tinted = {};      // last tinted copy of each file, so redraws stay cheap
    var drawId = 0;

    function choices(group) {
        return group.skins ? SKINS : group.options || group.colors;
    }

    function eachGroup(fn) {
        PARTS.forEach(function (part) { part.groups.forEach(fn); });
    }

    function load() {
        var saved = null;
        try { saved = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
        var s = Object.assign({}, DEFAULTS);
        if (!saved || typeof saved !== 'object') return s;
        eachGroup(function (g) {
            var v = saved[g.key];
            var ok = g.colors
                ? /^#[0-9a-f]{6}$/i.test(v)
                : choices(g).some(function (o) { return o[0] === v; });
            if (ok) s[g.key] = v;
        });
        return s;
    }

    function store() {
        try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
    }

    function skinColor(id) {
        return SKINS.filter(function (s) { return s[0] === id; })[0][2];
    }

    // [file, tint] from back to front, in the same order as the layers in the Krita file
    function layersFor(s) {
        var out = [];
        function add(file, tint) { out.push([file, tint || null]); }
        var skin = skinColor(s.skin);
        var ears = s.longEars !== 'none' && 'long-ears-' + s.longEars;
        var texture = s.texture !== 'none' && s.texture;

        if (ears) add(ears + '-far', skin);
        if (ears && texture) add(ears + '-far-' + texture);
        add('skin-' + s.skin);
        if (texture) add('texture-' + texture);
        if (s.horns !== 'none') add('horns-' + s.horns, s.hornColor);
        add('nose-' + s.nose);
        add('eye-outline');
        if (s.eyes === 'mirror') add('eyes-mirror');
        if (s.eyes === 'nightshine') add('eyes-nightshine', s.eyeColor);
        if (s.hair !== 'none') add('hair-' + s.hair, s.hairColor);
        add('mouth-' + s.mouth);
        if (s.eyes === 'plain') add('eye-color', s.eyeColor);
        if (ears) add(ears, skin);
        if (ears && texture) add(ears + '-' + texture);
        if (s.animalEars !== 'none') {
            add('animal-ears-' + s.animalEars, s.hairColor);
            add('animal-ears-' + s.animalEars + '-inner');
        }
        return out;
    }

    function getImage(file) {
        if (!images[file]) {
            images[file] = new Promise(function (resolve, reject) {
                var img = new Image();
                img.onload = function () { resolve(img); };
                img.onerror = function () {
                    delete images[file]; // let the next redraw try again
                    reject(new Error(file));
                };
                img.src = ART + file + '.png';
            });
        }
        return images[file];
    }

    // multiply keeps the black outlines black and turns the white areas into the color
    function tint(file, img, color) {
        if (!color || color === '#ffffff') return img;
        var hit = tinted[file];
        if (hit && hit.color === color) return hit.canvas;
        var c = document.createElement('canvas');
        c.width = W;
        c.height = H;
        var x = c.getContext('2d');
        x.drawImage(img, 0, 0);
        x.globalCompositeOperation = 'multiply';
        x.fillStyle = color;
        x.fillRect(0, 0, W, H);
        x.globalCompositeOperation = 'destination-in';
        x.drawImage(img, 0, 0);
        tinted[file] = { color: color, canvas: c };
        return c;
    }

    function compose(s) {
        var list = layersFor(s);
        return Promise.all(list.map(function (l) { return getImage(l[0]); })).then(function (imgs) {
            var c = document.createElement('canvas');
            c.width = W;
            c.height = H;
            var x = c.getContext('2d');
            x.fillStyle = s.backdrop;
            x.fillRect(0, 0, W, H);
            imgs.forEach(function (img, i) { x.drawImage(tint(list[i][0], img, list[i][1]), 0, 0); });
            return c;
        });
    }

    function describe() {
        var words = [];
        eachGroup(function (g) {
            if (g.colors) return;
            choices(g).forEach(function (o) {
                if (o[0] === state[g.key] && o[0] !== 'none') words.push(g.key.replace(/([A-Z])/g, ' $1').toLowerCase() + ' ' + o[1].toLowerCase());
            });
        });
        return 'Your critter: ' + words.join(', ');
    }

    function render() {
        var id = ++drawId;
        compose(state).then(function (art) {
            if (id !== drawId) return; // a newer choice is already being drawn
            var x = canvas.getContext('2d');
            x.imageSmoothingQuality = 'high';
            x.drawImage(art, 0, 0, W * SCALE, H * SCALE);
            canvas.setAttribute('aria-label', describe());
            status.textContent = '';
        }).catch(function () {
            if (id === drawId) status.textContent = 'Some of the art did not load. Pick anything to try again.';
        });
        refreshers.forEach(function (fn) { fn(); });
    }

    function set(key, value) {
        state[key] = value;
        store();
        render();
    }

    function button(label, onClick) {
        var b = document.createElement('button');
        b.type = 'button';
        if (label) b.textContent = label;
        b.addEventListener('click', onClick);
        return b;
    }

    function swatch(group, value, label, color) {
        var b = button('', function () { set(group.key, value); });
        b.className = 'portrait-swatch';
        b.style.backgroundColor = color;
        b.title = label;
        b.setAttribute('aria-label', label);
        refreshers.push(function () { b.setAttribute('aria-pressed', String(state[group.key] === value)); });
        return b;
    }

    function customColor(group) {
        var label = document.createElement('label');
        label.className = 'portrait-custom';
        var input = document.createElement('input');
        input.type = 'color';
        input.addEventListener('input', function () { set(group.key, input.value.toLowerCase()); });
        label.appendChild(input);
        label.appendChild(document.createTextNode(' Any color'));
        refreshers.push(function () { input.value = state[group.key]; });
        return label;
    }

    function thumbnail(group, value, label) {
        var b = button('', function () { set(group.key, value); });
        b.className = 'portrait-thumb';
        var c = document.createElement('canvas');
        c.width = c.height = 168;
        c.setAttribute('aria-hidden', 'true');
        var name = document.createElement('span');
        name.textContent = label;
        b.appendChild(c);
        b.appendChild(name);
        var latest = 0;
        refreshers.push(function () {
            b.setAttribute('aria-pressed', String(state[group.key] === value));
            var id = ++latest;
            var look = Object.assign({}, state);
            look[group.key] = value;
            compose(look).then(function (art) {
                if (id !== latest) return;
                var x = c.getContext('2d');
                x.imageSmoothingQuality = 'high';
                x.drawImage(art, group.crop[0], group.crop[1], group.crop[2], group.crop[2], 0, 0, c.width, c.height);
            }).catch(function () {});
        });
        return b;
    }

    function openPart(index) {
        current = index;
        refreshers = [];
        panel.textContent = '';
        Array.prototype.forEach.call(tabs.children, function (t, i) {
            t.setAttribute('aria-pressed', String(i === current));
        });
        PARTS[index].groups.forEach(function (group) {
            var set = document.createElement('fieldset');
            var legend = document.createElement('legend');
            legend.textContent = group.label;
            set.appendChild(legend);
            var row = document.createElement('div');
            row.className = 'portrait-row';
            choices(group).forEach(function (o) {
                if (group.options) row.appendChild(thumbnail(group, o[0], o[1]));
                else row.appendChild(swatch(group, o[0], o[1], group.skins ? o[2] : o[0]));
            });
            if (group.colors) row.appendChild(customColor(group));
            set.appendChild(row);
            if (group.note) {
                var note = document.createElement('p');
                note.textContent = group.note;
                set.appendChild(note);
            }
            panel.appendChild(set);
        });
        refreshers.forEach(function (fn) { fn(); });
    }

    function randomize() {
        eachGroup(function (g) {
            var list = choices(g);
            state[g.key] = list[Math.floor(Math.random() * list.length)][0];
        });
        store();
        render();
    }

    function save() {
        canvas.toBlob(function (blob) {
            if (!blob) {
                status.textContent = 'The picture could not be saved.';
                return;
            }
            var a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = 'my-critter.png';
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(function () { URL.revokeObjectURL(a.href); }, 10000);
        }, 'image/png');
    }

    PARTS.forEach(function (part, i) {
        tabs.appendChild(button(part.name, function () { openPart(i); }));
    });
    document.getElementById('portrait-random').addEventListener('click', randomize);
    document.getElementById('portrait-reset').addEventListener('click', function () {
        state = Object.assign({}, DEFAULTS);
        store();
        render();
    });
    document.getElementById('portrait-save').addEventListener('click', save);

    root.hidden = false;
    openPart(0);
    render();
})();
