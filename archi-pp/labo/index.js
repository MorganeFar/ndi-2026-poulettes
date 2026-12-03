// Affiche l'heure en temps réel au format hh-mm-ss
const timeAff = document.getElementById("time_aff");

// ajoute un 0 devant les nombres < 10 (ex : 7 -> "07")
function deuxChiffres(n) {
    return String(n).padStart(2, "0");
}

function formatHeure(date) {
    const hh = deuxChiffres(date.getHours());
    const mm = deuxChiffres(date.getMinutes());
    const ss = deuxChiffres(date.getSeconds());
    return `${hh}:${mm}:${ss}`;
}

function majHeure() {
    timeAff.textContent = formatHeure(new Date());
}

majHeure();                     // affichage immédiat
setInterval(majHeure, 1000);    // puis mise à jour chaque seconde


//CAPTEURS SIM
//portes
var door_pod_1_entry = false;
var door_pod_2_entry = false;
var door_pod_3_entry = false;
var door_pod_4_entry = false;
var door_pod_5_entry = false;


const PODS_IDS = ["alpha", "beta", "gamma", "delta", "epsilon"];
const SEUIL_FUITE_HPA = 950;   // en dessous : fuite (pod en rouge)
const pressions = {};          // valeurs réelles, derrière les getters / setters

PODS_IDS.forEach((id, i) => {
    const nom = `pod_${i + 1}_hpa`;
    Object.defineProperty(window, nom, {
        get: () => pressions[nom],
        set: (hpa) => {
            if (pressions[nom] === hpa) return;   // pas de changement : rien à faire
            pressions[nom] = hpa;
            afficherPression(id, hpa);           // déclenché à chaque nouvelle valeur
        },
    });
    window[nom] = 1013;   // valeur initiale (affichée tout de suite)
});

//chute de pression : pod_1_chute ... pod_5_chute (true / false)
// pod_X_chute = true  -> la pression du pod baisse jusqu'à 0
// pod_X_chute = false -> la baisse s'arrête (la pression reste où elle en est)
// Baisse exponentielle (droite sur une échelle logarithmique) : P(t) = P0 · e^(-t / τ)
// -> rapide au début, puis de plus en plus lente, comme une vraie dépressurisation.
const CHUTE_TAU_S = 10;        // τ : en 10 s la pression est divisée par e (~2,7)
const CHUTE_PAS_MS = 200;      // mise à jour toutes les 200 ms
const CHUTE_ZERO_HPA = 1;      // en dessous de 1 hPa on considère le vide : 0
const chutes = {};             // état true / false de chaque pod
const minuteursChute = {};     // minuteur de la baisse en cours, par pod

PODS_IDS.forEach((id, i) => {
    const nomChute = `pod_${i + 1}_chute`;
    const nomHpa = `pod_${i + 1}_hpa`;
    Object.defineProperty(window, nomChute, {
        get: () => chutes[nomChute],
        set: (actif) => {
            actif = Boolean(actif);
            if (chutes[nomChute] === actif) return;
            chutes[nomChute] = actif;

            if (actif) {
                const facteur = Math.exp(-(CHUTE_PAS_MS / 1000) / CHUTE_TAU_S);
                minuteursChute[nomChute] = setInterval(() => {
                    const suivante = window[nomHpa] * facteur;
                    // passe par le setter de pod_X_hpa : l'affichage suit
                    window[nomHpa] = suivante < CHUTE_ZERO_HPA ? 0 : suivante;
                    if (window[nomHpa] === 0) window[nomChute] = false;   // vide atteint : fin de la chute
                }, CHUTE_PAS_MS);
            } else {
                clearInterval(minuteursChute[nomChute]);
            }
        },
    });
    window[nomChute] = false;   // pas de chute au démarrage
});

//presence objets
var pod_1_obj_1 = true;
var pod_1_obj_2 = true;


//actionneurs



//INTÉRATIONS
// Pression des pods : affiche une valeur en hPa sous forme de kPa dans le bandeau du pod
// (appelée par le setter de pod_X_hpa à chaque changement)
function afficherPression(id, hpa) {
    const conteneur = document.getElementById(`pod-${id}`);
    if (!conteneur) return;
    const etat = conteneur.querySelector(".pod-state");
    const pod = conteneur.querySelector(".pod");
    const kpa = (hpa / 10).toFixed(1);   // 1 kPa = 10 hPa
    const fuite = hpa < SEUIL_FUITE_HPA;

    etat.textContent = fuite ? `Fuite · ${kpa} kPa` : `${kpa} kPa`;
    etat.classList.toggle("fuite", fuite);
    pod.classList.toggle("pod-breach", fuite);
}
