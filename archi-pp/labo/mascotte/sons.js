// SONS DE LA POULE : gloussements synthétisés avec la Web Audio API (aucun fichier son).
// Un "cot" = deux oscillateurs (voix rauque) passés dans un filtre (timbre de bec) + un petit
// bruit d'attaque (le "k"), avec une enveloppe très courte. Les cris assemblent plusieurs "cot".
//
// Les navigateurs bloquent le son tant que le visiteur n'a pas cliqué ou appuyé sur une touche :
// le contexte audio est créé / relancé à la première interaction.

const VOLUME = 0.22;           // volume général (0 à 1)
const INTERVALLE_MIN_MS = 350; // pas deux cris qui se chevauchent

let ctx = null;
let sortie = null;
let dernierSon = 0;

function contexte() {
    if (!ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        ctx = new AudioCtx();
        sortie = ctx.createGain();
        sortie.gain.value = VOLUME;
        sortie.connect(ctx.destination);
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
}
// déverrouillage du son à la première interaction
["pointerdown", "keydown"].forEach((type) =>
    document.addEventListener(type, () => contexte(), { once: true, capture: true }));

// bruit blanc court, partagé (attaque du "cot")
let bruit = null;
function tamponBruit(c) {
    if (!bruit) {
        bruit = c.createBuffer(1, Math.floor(c.sampleRate * 0.05), c.sampleRate);
        const d = bruit.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    return bruit;
}

// un "cot" : debut (s, temps du contexte), frequence de départ et d'arrivée (Hz), duree (s), force (0-1),
// rauque (1 = normal, plus = voix plus éraillée : trémolo plus fort et grain plus présent)
function cot(c, debut, { de, a, duree, force = 1, rauque = 1 }) {
    const env = c.createGain();
    env.gain.setValueAtTime(0.0001, debut);
    env.gain.exponentialRampToValueAtTime(force, debut + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, debut + duree);

    // timbre de bec : filtre passe-bande autour d'un formant
    const bec = c.createBiquadFilter();
    bec.type = "bandpass";
    bec.Q.value = 3;
    bec.frequency.setValueAtTime(de * 2.3, debut);
    bec.frequency.exponentialRampToValueAtTime(a * 2.3, debut + duree);
    bec.connect(env);
    env.connect(sortie);

    // voix : dent de scie + carré une quinte au-dessus, pour le côté rauque
    [["sawtooth", 1, 1], ["square", 1.5, 0.35 * rauque]].forEach(([forme, rapport, niveau]) => {
        const osc = c.createOscillator();
        const g = c.createGain();
        osc.type = forme;
        osc.frequency.setValueAtTime(de * rapport, debut);
        osc.frequency.exponentialRampToValueAtTime(a * rapport, debut + duree);
        // léger trémolo de gorge
        const vib = c.createOscillator();
        const vibG = c.createGain();
        vib.frequency.value = 38 + (rauque - 1) * 20;
        vibG.gain.value = de * rapport * 0.04 * rauque;
        vib.connect(vibG).connect(osc.frequency);
        g.gain.value = niveau;
        osc.connect(g).connect(bec);
        osc.start(debut); vib.start(debut);
        osc.stop(debut + duree + 0.02); vib.stop(debut + duree + 0.02);
    });

    // attaque : petit claquement de bruit filtré
    const src = c.createBufferSource();
    src.buffer = tamponBruit(c);
    const hp = c.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 1800;
    const gb = c.createGain();
    gb.gain.setValueAtTime(force * 0.6, debut);
    gb.gain.exponentialRampToValueAtTime(0.0001, debut + 0.03);
    src.connect(hp).connect(gb).connect(sortie);
    src.start(debut);
    src.stop(debut + 0.05);
}

// un peu de hasard pour que deux cris ne soient jamais identiques
const varie = (x, ecart = 0.08) => x * (1 + (Math.random() * 2 - 1) * ecart);

// cris : suite de "cot" [décalage (s), options]
const CRIS = {
    // petit gloussement tranquille : "cot… cot"
    glousse: () => [
        [0, { de: varie(520), a: varie(430), duree: 0.09, force: 0.6 }],
        [0.16, { de: varie(500), a: varie(420), duree: 0.08, force: 0.5 }],
    ],
    // "cot cot ?" : interpelle
    interpelle: () => [
        [0, { de: varie(540), a: varie(460), duree: 0.09, force: 0.8 }],
        [0.14, { de: varie(520), a: varie(450), duree: 0.09, force: 0.8 }],
        [0.3, { de: varie(480), a: varie(720), duree: 0.18, force: 0.9 }],
    ],
    // alerte : rafale de "cot" puis grand "CODÈÈÈK"
    alerte: () => [
        ...[0, 0.1, 0.2, 0.3].map((t) => [t, { de: varie(620), a: varie(520), duree: 0.07, force: 0.9 }]),
        [0.45, { de: varie(600), a: varie(900), duree: 0.16, force: 1 }],
        [0.6, { de: varie(900), a: varie(480), duree: 0.32, force: 1 }],
    ],
    // énervée : "COT-COT-COT-COT !" saccadés, aigus et éraillés, puis un cri rageur qui vibre
    enervee: () => {
        const rafale = [];
        let t = 0;
        for (let k = 0; k < 6; k++) {
            rafale.push([t, { de: varie(760, 0.12), a: varie(600, 0.12), duree: 0.06, force: 1, rauque: 2.2 }]);
            t += varie(0.085, 0.25);   // rythme irrégulier : elle s'agace
        }
        return [
            ...rafale,
            [t + 0.06, { de: varie(700), a: varie(1050), duree: 0.12, force: 1, rauque: 2.5 }],
            [t + 0.18, { de: varie(1050), a: varie(620), duree: 0.38, force: 1, rauque: 3 }],
        ];
    },
    // contente : deux "cot" qui montent
    content: () => [
        [0, { de: varie(450), a: varie(540), duree: 0.09, force: 0.7 }],
        [0.13, { de: varie(520), a: varie(660), duree: 0.12, force: 0.8 }],
    ],
    // ponte : "cot… cot… cot… CODÈÈÈÈK !"
    oeuf: () => [
        [0, { de: varie(500), a: varie(430), duree: 0.09, force: 0.7 }],
        [0.35, { de: varie(500), a: varie(430), duree: 0.09, force: 0.7 }],
        [0.7, { de: varie(500), a: varie(430), duree: 0.09, force: 0.7 }],
        [0.95, { de: varie(560), a: varie(950), duree: 0.18, force: 1 }],
        [1.12, { de: varie(950), a: varie(460), duree: 0.45, force: 1 }],
    ],
    // fin de partie : long cri qui retombe
    triste: () => [
        [0, { de: varie(620), a: varie(520), duree: 0.15, force: 0.8 }],
        [0.2, { de: 560, a: 230, duree: 0.7, force: 0.9 }],
    ],
};

/** Joue le cri `nom` (clé de CRIS). Sans effet si le son n'est pas encore déverrouillé. */
export function crier(nom) {
    const c = contexte();
    if (!c || c.state !== "running" || !CRIS[nom]) return;
    const maintenant = performance.now();
    if (maintenant - dernierSon < INTERVALLE_MIN_MS) return;
    dernierSon = maintenant;
    const t0 = c.currentTime + 0.02;
    CRIS[nom]().forEach(([decalage, options]) => cot(c, t0 + decalage, options));
}
