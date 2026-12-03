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
// Salles et actions : une seule salle sélectionnée à la fois
// (cliquer une salle la sélectionne et désélectionne l'autre ; re-cliquer la désélectionne).
// Les boutons du menu Actions agissent sur la salle sélectionnée.
const etatsSalles = new Map();      // bouton de salle -> { portesFermees, enfumee, gardes }
const sallesChoisies = new Set();   // salles actuellement sélectionnées

const btnPortes = document.getElementById("btn-fermer-portes");
const btnFumee = document.getElementById("btn-enfumer");
const btnGardes = document.getElementById("btn-gardes");
const texteSalle = document.getElementById("salle-choisie");

function nomSalle(salle) {
    const pod = salle.closest(".pod-container").querySelector(".pod-name").textContent;
    const nom = salle.querySelector(".room-name").innerText.replace(/\s+/g, " ");   // "Support<br>vie" -> "Support vie"
    return `${pod} · ${nom}`;
}

// met à jour l'apparence d'une salle et son statut d'après son état
function afficherSalle(salle) {
    const etat = etatsSalles.get(salle);
    // les portes de la salle suivent "Fermer / Ouvrir les portes"
    (portesDeSalle.get(salle) || []).forEach(afficherPorte);
    salle.classList.toggle("fermee", etat.portesFermees);
    salle.classList.toggle("enfumee", etat.enfumee);
    salle.classList.toggle("gardes", etat.gardes);

    const statuts = [];
    if (etat.portesFermees) statuts.push("Fermée");
    if (etat.enfumee) statuts.push("Fumée");
    if (etat.gardes) statuts.push("Gardes");
    salle.querySelector(".room-status").textContent =
        statuts.length ? statuts.join(" · ") : salle.dataset.statutInitial;
}

// seules les salles d'exposition (Salle 1 / Salle 2 des pods) peuvent être enfumées
function estExposition(salle) {
    return salle.classList.contains("room-a") || salle.classList.contains("room-b");
}

// vrai si l'état est actif dans TOUTES les salles sélectionnées
function tousActifs(cle) {
    return [...sallesChoisies].every((s) => etatsSalles.get(s)[cle]);
}

// met à jour le menu Actions d'après les salles sélectionnées
function afficherActions() {
    const nb = sallesChoisies.size;
    [btnPortes, btnFumee, btnGardes].forEach((b) => { b.disabled = nb === 0; });
    // fumée : seulement pour une salle d'exposition
    btnFumee.disabled = nb === 0 || ![...sallesChoisies].every(estExposition);
    btnFumee.title = nb && btnFumee.disabled ? "Seules les salles d'exposition peuvent être enfumées" : "";
    if (nb === 0) {
        texteSalle.textContent = "Cliquez sur une salle pour la sélectionner";
    } else {
        texteSalle.textContent = `Salle : ${nomSalle([...sallesChoisies][0])}`;
    }
    btnPortes.textContent = nb && tousActifs("portesFermees") ? "Ouvrir les portes" : "Fermer les portes";
    btnFumee.textContent = nb && tousActifs("enfumee") ? "Arrêter la fumée" : "Enfumer";
    btnGardes.textContent = nb && tousActifs("gardes") ? "Rappeler les gardes" : "Envoyer les gardes";
}

// Portes : chaque porte relie 1 ou 2 salles (data-rooms) du même pod.
// - clic sur une porte : ouverte <-> fermée
// - si une des salles reliées a ses portes fermées (bouton Actions) : porte verrouillée
const CLASSES_SALLES = { a: "room-a", b: "room-b", sas: "room-sas", garde: "room-garde", tech: "room-tech", full: "room-full" };
const etatsPortes = new Map();     // porte -> { ouverte }
const sallesDePorte = new Map();   // porte -> [salles]
const portesDeSalle = new Map();   // salle -> [portes]
const MOTS_PORTE = { ouverte: "ouverte", fermee: "fermée", verrouillee: "verrouillée" };

function etatPorte(porte) {
    const verrou = sallesDePorte.get(porte).some((s) => etatsSalles.get(s)?.portesFermees);
    if (verrou) return "verrouillee";
    return etatsPortes.get(porte).ouverte ? "ouverte" : "fermee";
}

function afficherPorte(porte) {
    const etat = etatPorte(porte);
    porte.classList.toggle("ouverte", etat === "ouverte");
    porte.classList.toggle("verrouillee", etat === "verrouillee");
    const texte = `Porte ${porte.dataset.label} — ${MOTS_PORTE[etat]}`;
    porte.setAttribute("aria-label", texte);
    porte.title = texte;
}

document.querySelectorAll(".door").forEach((porte) => {
    const pod = porte.closest(".pod");
    const salles = porte.dataset.rooms.split(" ")
        .map((cle) => pod.querySelector(`.${CLASSES_SALLES[cle]}`))
        .filter(Boolean);
    sallesDePorte.set(porte, salles);
    salles.forEach((s) => {
        if (!portesDeSalle.has(s)) portesDeSalle.set(s, []);
        portesDeSalle.get(s).push(porte);
    });
    etatsPortes.set(porte, { ouverte: false });

    porte.addEventListener("click", () => {
        if (etatPorte(porte) === "verrouillee") return;   // verrouillée : rien
        const e = etatsPortes.get(porte);
        e.ouverte = !e.ouverte;
        afficherPorte(porte);
    });
});

document.querySelectorAll(".room").forEach((salle) => {
    etatsSalles.set(salle, { portesFermees: false, enfumee: false, gardes: false });
    salle.dataset.statutInitial = salle.querySelector(".room-status").textContent;
    salle.setAttribute("aria-pressed", "false");

    // clic : sélectionne cette salle seule (ou la désélectionne si elle l'était déjà)
    salle.addEventListener("click", () => {
        const choisie = !sallesChoisies.has(salle);
        // désélectionne la salle précédente
        sallesChoisies.forEach((autre) => {
            autre.classList.remove("selected");
            autre.setAttribute("aria-pressed", "false");
        });
        sallesChoisies.clear();
        if (choisie) {
            sallesChoisies.add(salle);
            salle.classList.add("selected");
            salle.setAttribute("aria-pressed", "true");
        }
        afficherActions();
    });
});

// un bouton active l'état dans toutes les salles sélectionnées,
// ou le désactive partout s'il était déjà actif dans toutes
function basculer(cle) {
    if (sallesChoisies.size === 0) return;
    const valeur = !tousActifs(cle);
    sallesChoisies.forEach((salle) => {
        if (cle === "enfumee" && !estExposition(salle)) return;   // sécurité : pas de fumée hors exposition
        etatsSalles.get(salle)[cle] = valeur;
        afficherSalle(salle);
    });
    afficherActions();
}
document.querySelectorAll(".door").forEach(afficherPorte);   // état initial des portes
btnPortes.addEventListener("click", () => basculer("portesFermees"));
btnFumee.addEventListener("click", () => basculer("enfumee"));
btnGardes.addEventListener("click", () => basculer("gardes"));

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
