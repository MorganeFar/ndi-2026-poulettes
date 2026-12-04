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


//JOURNAL DES ÉVÉNEMENTS
// journal(niveau, texte, salle) ajoute un événement en haut du journal.
// niveau : "crit" (critique), "warn" (avertissement) ou "info".
// salle : bouton de salle concerné (cliquer l'événement la sélectionne), ou null.
// Les événements critiques et avertissements sont à acquitter.
const NIVEAUX = { crit: "Critique", warn: "Avertissement", info: "Info" };
const JOURNAL_MAX = 50;   // au-delà, les plus anciens sont supprimés
const journalListe = document.getElementById("journal-liste");
const btnAcquitterTout = document.getElementById("btn-acquitter-tout");

function majAcquitterTout() {
    btnAcquitterTout.disabled = !journalListe.querySelector(".evt:not(.acquitte)");
}

function acquitter(li) {
    li.classList.add("acquitte");
    li.querySelector(".evt-niveau").textContent = `${NIVEAUX[li.dataset.niveau]} · acquitté`;
    li.querySelector(".evt-acquitter")?.remove();
    majAcquitterTout();
}

export function journal(niveau, texte, salle = null) {
    const li = document.createElement("li");
    li.className = `evt evt-${niveau}`;
    li.dataset.niveau = niveau;

    const point = document.createElement("span");
    point.className = "evt-point";

    const corps = document.createElement("div");
    corps.className = "evt-corps";

    const btnTexte = document.createElement("button");
    btnTexte.type = "button";
    btnTexte.className = "evt-texte";
    btnTexte.textContent = texte;
    if (salle) btnTexte.addEventListener("click", () => selectionnerSalle(salle));
    else btnTexte.disabled = true;

    const meta = document.createElement("div");
    meta.className = "evt-meta";
    const heure = document.createElement("time");
    heure.textContent = formatHeure(new Date());
    const niveauTxt = document.createElement("span");
    niveauTxt.className = "evt-niveau";
    niveauTxt.textContent = NIVEAUX[niveau];
    meta.append(heure, ` · ${salle ? nomSalle(salle) : "Base"} · `, niveauTxt);

    corps.append(btnTexte, meta);
    li.append(point, corps);

    if (niveau === "info") {
        li.classList.add("acquitte");   // une info n'a pas besoin d'être acquittée
    } else {
        const btnAck = document.createElement("button");
        btnAck.type = "button";
        btnAck.className = "btn btn-sm evt-acquitter";
        btnAck.textContent = "Acquitter";
        btnAck.addEventListener("click", () => acquitter(li));
        li.append(btnAck);
    }

    journalListe.prepend(li);   // le plus récent en haut
    while (journalListe.children.length > JOURNAL_MAX) journalListe.lastElementChild.remove();
    majAcquitterTout();
    ecouteursJournal.forEach((ecouteur) => ecouteur(niveau, texte, salle));
}

// d'autres modules (la mascotte) peuvent réagir à chaque événement du journal
const ecouteursJournal = [];
export function ecouterJournal(ecouteur) {
    ecouteursJournal.push(ecouteur);
}

btnAcquitterTout.addEventListener("click", () => {
    journalListe.querySelectorAll(".evt:not(.acquitte)").forEach(acquitter);
});


//CAPTEURS SIM
//portes
var door_pod_1_entry = false;
var door_pod_2_entry = false;
var door_pod_3_entry = false;
var door_pod_4_entry = false;
var door_pod_5_entry = false;


export const PODS_IDS = ["alpha", "beta", "gamma", "delta", "epsilon"];
const SEUIL_FUITE_HPA = 950;   // en dessous : fuite (pod en rouge)
const SEUIL_DESTRUCTION_HPA = 500;   // en dessous (50 kPa) : pod détruit, écran "Viré"
const debutService = Date.now();     // pour le temps de service affiché à la fin
let partieTerminee = false;
const pressions = {};          // valeurs réelles, derrière les getters / setters
const fuitesPods = {};         // dernier état fuite / normal de chaque pod (pour le journal)

// nom affiché d'un pod : "alpha" -> "Alpha" (lu dans le bandeau : "POD ALPHA")
export function nomPodAffiche(id) {
    const b = document.querySelector(`#pod-${id} .pod-name`);
    const nom = b ? b.textContent.replace(/^POD\s+/, "") : id;
    return nom.charAt(0) + nom.slice(1).toLowerCase();
}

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

//fuites : pod_X_salleY_chute (true / false), une variable par salle
// Numéros des salles dans chaque pod :
//   salle1 = Salle 1, salle2 = Salle 2, salle3 = Sas, salle4 = Garde, salle5 = Support vie
//   pod Alpha : salle1 = Accueil (sa seule salle)
//   pod_2_salle1_chute = true  -> fuite dans la Salle 1 du pod 2
//   pod_2_salle1_chute = false -> fuite réparée
// Tant qu'une salle en fuite a ses portes ouvertes, la pression du pod baisse jusqu'à 0
// (baisse exponentielle : P(t) = P0 · e^(-t / τ) ; plusieurs fuites ouvertes = baisse plus rapide).
// Fermer les portes de la salle (menu Actions) l'isole : sa fuite est contenue.
// Quand plus aucune fuite n'est ouverte, le support vie ramène la pression à la normale.
const CHUTE_TAU_S = 30;        // τ : en 30 s la pression est divisée par e (~2,7) ; 101,3 -> 50 kPa en ~21 s
const CHUTE_PAS_MS = 200;      // mise à jour toutes les 200 ms
const CHUTE_ZERO_HPA = 1;      // en dessous de 1 hPa on considère le vide : 0
const PRESSION_NORMALE_HPA = 1013;
const fuites = {};             // id du pod -> Set des clés de salles en fuite
const fuitesIsolees = {};      // "pod-clé" -> la salle en fuite est-elle isolée ?
const minuteursFuite = {};     // minuteur de la fuite / remontée en cours, par pod

export function salleDuPod(id, cle) {
    return cle ? document.querySelector(`#pod-${id} .room-${cle}`) : null;
}
// clés des salles d'un pod, dans l'ordre du HTML (a, b, sas, garde, tech / full)
export function clesSallesDuPod(id) {
    return [...document.querySelectorAll(`#pod-${id} .room`)]
        .map((s) => [...s.classList].find((c) => c.startsWith("room-")).slice(5));
}
function cleDeSalle(salle) {
    return [...salle.classList].find((c) => c.startsWith("room-")).slice(5);
}
function podDeSalle(salle) {
    return salle.closest(".pod-container").id.replace("pod-", "");
}
// vrai si cette salle est en fuite
function salleEnFuite(salle) {
    return Boolean(fuites[podDeSalle(salle)]?.has(cleDeSalle(salle)));
}
// la salle a ses portes fermées ET aucune porte forcée : sa fuite est contenue
// (une porte forcée ne ferme plus tant que les techniciens ne l'ont pas réparée)
function porteForceeDansSalle(salle) {
    return (portesDeSalle.get(salle) || []).find((p) => etatsPortes.get(p)?.forcee) || null;
}
function salleIsolee(salle) {
    return Boolean(etatsSalles.get(salle)?.portesFermees) && !porteForceeDansSalle(salle);
}

// un pas de simulation : baisse si une fuite est ouverte, sinon remontée vers la normale
// PAUSE (console uniquement : pause() / reprendre()) : fige les menaces (fuites et intrusions, ici et dans events.js) :
// la pression ne bouge plus, aucune nouvelle fuite ni équipe, les équipes en place attendent,
// et le compte à rebours de l'intrusion s'arrête (rien ne démarre pendant la pause).
// Les équipes du joueur (gardes, techniciens) et la fumée continuent.
export let simulationEnPause = false;

export function basculerPause(enPause = !simulationEnPause) {
    if (enPause === simulationEnPause) return;
    simulationEnPause = enPause;
    journal("info", enPause ? "Simulation en pause : fuites et intrusions figées" : "Simulation reprise", null);
    document.dispatchEvent(new CustomEvent("labo:pause", { detail: { enPause } }));
}

function pasFuite(id, nomHpa) {
    if (simulationEnPause) return;   // pause : la pression reste où elle est
    const facteur = Math.exp(-(CHUTE_PAS_MS / 1000) / CHUTE_TAU_S);
    let ouvertes = 0;

    fuites[id].forEach((cle) => {
        const salle = salleDuPod(id, cle);
        const isolee = salleIsolee(salle);
        const k = `${id}-${cle}`;
        // journal quand la salle en fuite est isolée ou rouverte
        if (fuitesIsolees[k] !== isolee) {
            fuitesIsolees[k] = isolee;
            if (isolee) journal("info", "Fuite contenue — salle isolée, portes verrouillées", salle);
            else journal("crit", "Fuite de nouveau active — portes de la salle rouvertes", salle);
            afficherSalle(salle);
        }
        if (!isolee) ouvertes++;
    });

    let hpa = window[nomHpa];
    if (ouvertes > 0) {
        hpa *= facteur ** ouvertes;                                          // l'air s'échappe
        if (hpa < CHUTE_ZERO_HPA) hpa = 0;
    } else {
        hpa = PRESSION_NORMALE_HPA - (PRESSION_NORMALE_HPA - hpa) * facteur;   // le support vie rétablit
        if (PRESSION_NORMALE_HPA - hpa < 0.5) hpa = PRESSION_NORMALE_HPA;
    }
    window[nomHpa] = hpa;   // passe par le setter de pod_X_hpa : l'affichage suit

    // plus de fuite et pression revenue : on arrête la simulation de ce pod
    if (fuites[id].size === 0 && hpa === PRESSION_NORMALE_HPA) {
        clearInterval(minuteursFuite[id]);
        delete minuteursFuite[id];
    }
}

PODS_IDS.forEach((id, i) => {
    const nomHpa = `pod_${i + 1}_hpa`;
    fuites[id] = new Set();

    clesSallesDuPod(id).forEach((cle, n) => {
        const nomChute = `pod_${i + 1}_salle${n + 1}_chute`;
        Object.defineProperty(window, nomChute, {
            get: () => fuites[id].has(cle),
            set: (valeur) => {
                const actif = Boolean(valeur);
                if (fuites[id].has(cle) === actif) return;   // pas de changement
                const salle = salleDuPod(id, cle);

                if (actif) {
                    fuites[id].add(cle);
                    fuitesIsolees[`${id}-${cle}`] = salleIsolee(salle);
                    journal("crit", "Brèche de coque — fuite d'air dans la salle", salle);
                } else {
                    fuites[id].delete(cle);
                    delete fuitesIsolees[`${id}-${cle}`];
                    journal("info", "Fuite réparée", salle);
                }
                afficherSalle(salle);
                afficherActions();   // libellé du bouton "Simuler une fuite" à jour

                if (!minuteursFuite[id]) {
                    minuteursFuite[id] = setInterval(() => pasFuite(id, nomHpa), CHUTE_PAS_MS);
                }
            },
        });
    });
});

//presence objets
var pod_1_obj_1 = true;
var pod_1_obj_2 = true;


//actionneurs



//INTÉRATIONS
// Salles et actions : une seule salle sélectionnée à la fois
// (cliquer une salle la sélectionne et désélectionne l'autre ; re-cliquer la désélectionne).
// Les boutons du menu Actions agissent sur la salle sélectionnée.
export const etatsSalles = new Map();      // bouton de salle -> { portesFermees, enfumee, gardes }
const sallesChoisies = new Set();   // salles actuellement sélectionnées

const btnPortes = document.getElementById("btn-fermer-portes");
const btnFumee = document.getElementById("btn-enfumer");
const btnGardes = document.getElementById("btn-gardes");
const btnTechniciens = document.getElementById("btn-techniciens");
const btnSimulerFuite = document.getElementById("btn-simuler-fuite");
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
    const densite = densitesFumee.get(salle) || 0;
    const fumee = densite > 0;
    salle.classList.toggle("enfumee", fumee);
    salle.style.setProperty("--fumee", densite.toFixed(3));   // opacité de la fumée (0 à 1)
    salle.classList.toggle("gardes", etat.gardes);
    const fuite = salleEnFuite(salle);
    salle.classList.toggle("fuite", fuite);
    salle.classList.toggle("isolee", fuite && salleIsolee(salle));

    const statuts = [];
    if (fuite) statuts.push(salleIsolee(salle) ? "Fuite isolée" : "FUITE");
    if (etat.portesFermees) statuts.push("Fermée");
    if (fumee) {
        if (etat.enfumee) statuts.push("Fumée");
        else if (sallesEnfumeesAvant.has(salle)) statuts.push("Fumée (propagée)");
        else statuts.push("Fumée (se dissipe)");
    }
    if (etat.gardes) statuts.push("Gardes");
    const enRoute = gardes.destination === salle;
    if (enRoute) statuts.push(`Gardes dans ${secondesRestantesGardes()} s`);
    salle.classList.toggle("gardes-en-route", enRoute);
    // techniciens (2 équipes) : en route, en réparation ou sur place
    let techPresents = false;
    equipesTech.forEach((eq) => {
        if (eq.destination === salle) {
            statuts.push(`Tech ${eq.nom} dans ${secondesRestantes(eq.arrivee)} s`);
            techPresents = true;
        } else if (eq.deployes && eq.position === salle) {
            if (eq.travail) statuts.push(`Tech ${eq.nom} : réparation ${eq.travail.type === "porte" ? "porte " : ""}${secondesRestantes(eq.travail.fin)} s`);
            else statuts.push(`Tech ${eq.nom}`);
            techPresents = true;
        }
    });
    salle.classList.toggle("techniciens", techPresents);
    salle.querySelector(".room-status").textContent =
        statuts.length ? statuts.join(" · ") : salle.dataset.statutInitial;
}

// FUMÉE : l'opérateur enfume une salle d'exposition ; par une porte ouverte ou forcée (cassée),
// la fumée passe dans la salle voisine, et ainsi de suite de proche en proche.
// Une porte fermée ou verrouillée l'arrête.
let sallesEnfumeesAvant = new Set();

function calculerSallesEnfumees() {
    const enfumees = new Set();
    const file = [];
    etatsSalles.forEach((etat, salle) => {
        if (etat.enfumee) { enfumees.add(salle); file.push(salle); }
    });
    while (file.length) {
        const salle = file.shift();
        (portesDeSalle.get(salle) || []).forEach((porte) => {
            const etat = etatPorte(porte);
            if (etat !== "ouverte" && etat !== "forcee") return;   // porte fermée ou verrouillée : bloque
            sallesDePorte.get(porte).forEach((voisine) => {
                if (!enfumees.has(voisine)) { enfumees.add(voisine); file.push(voisine); }
            });
        });
    }
    return enfumees;
}
// densité de fumée de chaque salle, de 0 (air clair) à 1 (pleine fumée) : elle monte vite
// quand la fumée arrive, puis se dissipe progressivement quand elle n'est plus alimentée
// (fumée arrêtée, ou porte refermée entre la salle et la source)
const FUMEE_MONTEE_S = 2;          // de 0 à pleine fumée
const FUMEE_DISSIPATION_S = 15;    // de pleine fumée à air clair
const FUMEE_SEUIL_RALENTI = 0.4;   // au-dessus, les cambrioleurs sont ralentis
const FUMEE_PAS_MS = 200;
const densitesFumee = new Map();

// vrai si la fumée est assez dense pour ralentir les cambrioleurs (utilisé par events.js)
export function salleEnfumee(salle) {
    return (densitesFumee.get(salle) || 0) >= FUMEE_SEUIL_RALENTI;
}

function pasFumee() {
    const alimentees = sallesEnfumeesAvant;   // salles reliées à une source (mis à jour par rafraichirFumee)
    const dt = FUMEE_PAS_MS / 1000;
    etatsSalles.forEach((etat, salle) => {
        const avant = densitesFumee.get(salle) || 0;
        let d = avant;
        if (alimentees.has(salle)) d = Math.min(1, d + dt / FUMEE_MONTEE_S);
        else d = Math.max(0, d - dt / FUMEE_DISSIPATION_S);
        if (d === avant) return;
        densitesFumee.set(salle, d);
        afficherSalle(salle);
    });
}
setInterval(pasFumee, FUMEE_PAS_MS);
// à appeler quand la fumée ou une porte forcée change : met à jour toutes les salles
export function rafraichirFumee() {
    const maintenant = calculerSallesEnfumees();
    maintenant.forEach((salle) => {
        if (!sallesEnfumeesAvant.has(salle) && !etatsSalles.get(salle).enfumee) {
            journal("warn", "Fumée propagée par une porte ouverte", salle);
        }
    });
    sallesEnfumeesAvant = maintenant;
    etatsSalles.forEach((etat, salle) => afficherSalle(salle));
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
    // simulation : ouvrir (ou arrêter) une fuite dans la salle sélectionnée
    btnSimulerFuite.disabled = nb === 0;
    btnSimulerFuite.textContent = nb && salleEnFuite([...sallesChoisies][0]) ? "Arrêter la fuite simulée" : "Simuler une fuite";
    btnSimulerFuite.title = nb ? "" : "Cliquez sur une salle pour y simuler une fuite";
    [btnPortes, btnFumee, btnGardes, btnTechniciens].forEach((b) => { b.disabled = nb === 0; });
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
    // une seule équipe de gardes : déployée ici, en route ici, ou ailleurs
    const choisie = [...sallesChoisies][0];
    const ailleurs = salleDesGardes() || gardes.destination;
    btnGardes.title = "";
    if (nb && etatsSalles.get(choisie).gardes) {
        btnGardes.textContent = "Rappeler les gardes";
    } else if (nb && gardes.destination === choisie) {
        btnGardes.textContent = "Annuler le trajet des gardes";
    } else if (ailleurs) {
        btnGardes.textContent = "Déplacer les gardes ici";
        btnGardes.title = `Équipe de gardes (${GARDES_MAX}) ${gardes.destination ? "en route vers" : "actuellement en"} : ${nomSalle(ailleurs)}`;
    } else {
        btnGardes.textContent = "Envoyer les gardes";
    }
    if (nb) {
        const duree = dureeTrajetGardes(gardes.position, choisie);
        if (!etatsSalles.get(choisie).gardes && gardes.destination !== choisie) {
            btnGardes.title += `${btnGardes.title ? " — " : ""}trajet : ${duree} s`;
        }
    }

    // deux équipes de techniciens : l'une est ici ou en route ici -> la rappeler ;
    // sinon on envoie la plus proche des équipes libres (ou on déplace la plus proche)
    btnTechniciens.title = "";
    const techIci = nb ? equipeTechIci(choisie) : null;
    const techVers = nb ? equipeTechVers(choisie) : null;
    if (techIci) {
        btnTechniciens.textContent = `Rappeler les techniciens ${techIci.nom}`;
    } else if (techVers) {
        btnTechniciens.textContent = `Annuler le trajet des techniciens ${techVers.nom}`;
    } else if (nb) {
        const eq = choisirEquipeTech(choisie);
        const duree = dureeTrajetGardes(eq.position, choisie);
        btnTechniciens.textContent = equipeTechDisponible(eq) ? `Envoyer les techniciens ${eq.nom}` : `Déplacer les techniciens ${eq.nom} ici`;
        btnTechniciens.title = `trajet : ${duree} s, réparation : ${TECH_REPARATION_S} s`
            + (equipeTechDisponible(eq) ? "" : ` — ${eq.destination ? "en route vers" : "actuellement en"} : ${nomSalle(eq.destination || eq.position)}`);
    } else {
        btnTechniciens.textContent = "Envoyer les techniciens";
    }
}

// Portes : chaque porte relie 1 ou 2 salles (data-rooms) du même pod.
// - clic sur une porte : ouverte <-> fermée
// - si une des salles reliées a ses portes fermées (bouton Actions) : porte verrouillée
const CLASSES_SALLES = { a: "room-a", b: "room-b", sas: "room-sas", garde: "room-garde", tech: "room-tech", full: "room-full" };
// État des portes au début : le parcours des visiteurs est ouvert (Salle 1 ↔ Salle 2, Sas ↔ Salle 1),
// les portes de service (Garde, Support vie) et les sas extérieurs sont fermés.
// Valeurs : l'attribut data-rooms des portes ouvertes.
const PORTES_OUVERTES_PAR_DEFAUT = ["a b", "a sas"];
export const etatsPortes = new Map();     // porte -> { ouverte, forcee }
export const sallesDePorte = new Map();   // porte -> [salles]
export const portesDeSalle = new Map();   // salle -> [portes]
const MOTS_PORTE = { ouverte: "ouverte", fermee: "fermée", verrouillee: "verrouillée", forcee: "forcée (cassée)" };

export function etatPorte(porte) {
    // porte forcée par des cambrioleurs : cassée, elle reste ouverte même si la salle est verrouillée
    if (etatsPortes.get(porte).forcee) return "forcee";
    const verrou = sallesDePorte.get(porte).some((s) => etatsSalles.get(s)?.portesFermees);
    if (verrou) return "verrouillee";
    return etatsPortes.get(porte).ouverte ? "ouverte" : "fermee";
}

export function afficherPorte(porte) {
    const etat = etatPorte(porte);
    porte.classList.toggle("ouverte", etat === "ouverte");
    porte.classList.toggle("verrouillee", etat === "verrouillee");
    porte.classList.toggle("forcee", etat === "forcee");
    const texte = `Porte ${porte.dataset.label} — ${MOTS_PORTE[etat]}${etat === "forcee" ? " : à réparer par les techniciens" : ""}`;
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
    etatsPortes.set(porte, { ouverte: PORTES_OUVERTES_PAR_DEFAUT.includes(porte.dataset.rooms), forcee: false });

    porte.addEventListener("click", () => {
        if (etatPorte(porte) === "verrouillee") return;   // verrouillée : rien
        const e = etatsPortes.get(porte);
        // porte forcée : cassée, elle ne se ferme plus ; seuls les techniciens peuvent la réparer
        if (e.forcee) return;
        e.ouverte = !e.ouverte;
        rafraichirFumee();   // une porte ouverte laisse passer la fumée
        afficherPorte(porte);
        const salle = sallesDePorte.get(porte)[0];
        const exterieur = porte.classList.contains("door-pt");
        journal(e.ouverte && exterieur ? "warn" : "info",
            `${exterieur ? "Sas extérieur" : `Porte ${porte.dataset.label}`} ${e.ouverte ? "ouverte" : "fermée"} par l'opérateur`, salle);
    });
});

document.querySelectorAll(".room").forEach((salle) => {
    etatsSalles.set(salle, { portesFermees: false, enfumee: false, gardes: false });
    salle.dataset.statutInitial = salle.querySelector(".room-status").textContent;
    salle.setAttribute("aria-pressed", "false");

    // clic : sélectionne cette salle seule (ou la désélectionne si elle l'était déjà)
    salle.addEventListener("click", () => {
        selectionnerSalle(sallesChoisies.has(salle) ? null : salle);
    });
});

// sélectionne une seule salle (null = aucune)
function selectionnerSalle(salle) {
    sallesChoisies.forEach((autre) => {
        autre.classList.remove("selected");
        autre.setAttribute("aria-pressed", "false");
    });
    sallesChoisies.clear();
    if (salle) {
        sallesChoisies.add(salle);
        salle.classList.add("selected");
        salle.setAttribute("aria-pressed", "true");
    }
    afficherActions();
}

// messages du journal pour chaque action : [désactivée, activée]
const MESSAGES_ACTIONS = {
    portesFermees: [["info", "Portes rouvertes"], ["info", "Portes fermées et verrouillées"]],
    enfumee: [["info", "Fumée arrêtée"], ["warn", "Salle enfumée"]],
};

// GARDES : une seule équipe, qui met du temps à se déplacer.
// - au départ elle est à l'accueil (pod Alpha)
// - dans un même pod : GARDES_TEMPS_SALLE_S par salle traversée (ils ont les clés : portes verrouillées comprises)
// - vers un autre pod : sortie par le sas, GARDES_TEMPS_POD_S de trajet en surface, puis entrée par le sas du pod visé
// - pendant le trajet la salle visée affiche "Gardes dans Ns" ; à l'arrivée seulement, etat.gardes = true
//   (c'est à ce moment qu'ils peuvent arrêter des cambrioleurs)
const GARDES_MAX = 1;
const GARDES_TEMPS_SALLE_S = 2;   // passer d'une salle à la voisine
const GARDES_TEMPS_POD_S = 6;     // aller d'un pod à un autre par la surface
const gardes = {
    position: document.querySelector("#pod-alpha .room"),   // salle où ils sont (ou d'où ils sont partis)
    destination: null,   // salle visée pendant un trajet
    arrivee: 0,          // heure d'arrivée prévue (ms)
    minuteur: null,
};

// salle où l'équipe est déployée (ou null)
function salleDesGardes() {
    for (const [salle, etat] of etatsSalles) if (etat.gardes) return salle;
    return null;
}

// nombre de salles à traverser entre deux salles d'un même pod (portes comprises, verrouillées ou non)
function nbSallesEntre(depart, arrivee) {
    const dist = new Map([[depart, 0]]);
    const file = [depart];
    while (file.length) {
        const s = file.shift();
        if (s === arrivee) return dist.get(s);
        (portesDeSalle.get(s) || []).forEach((porte) => {
            sallesDePorte.get(porte).forEach((v) => {
                if (!dist.has(v)) { dist.set(v, dist.get(s) + 1); file.push(v); }
            });
        });
    }
    return 0;
}
// salle du pod qui donne sur l'extérieur (celle qui a le sas)
function salleDuSas(salle) {
    const porte = salle.closest(".pod").querySelector(".door-pt");
    return sallesDePorte.get(porte)[0];
}
// durée du trajet des gardes (en secondes)
function dureeTrajetGardes(depart, arrivee) {
    if (depart.closest(".pod") === arrivee.closest(".pod")) {
        return nbSallesEntre(depart, arrivee) * GARDES_TEMPS_SALLE_S;
    }
    return (nbSallesEntre(depart, salleDuSas(depart)) + nbSallesEntre(salleDuSas(arrivee), arrivee)) * GARDES_TEMPS_SALLE_S
        + GARDES_TEMPS_POD_S;
}
function secondesRestantesGardes() {
    return Math.max(0, Math.ceil((gardes.arrivee - Date.now()) / 1000));
}

function envoyerGardes(salle) {
    // quitte la salle où ils étaient déployés, ou abandonne le trajet en cours
    const deployes = salleDesGardes();
    if (deployes) {
        etatsSalles.get(deployes).gardes = false;
        afficherSalle(deployes);
    }
    if (gardes.destination) annulerTrajetGardes();

    const duree = dureeTrajetGardes(gardes.position, salle);
    if (duree === 0) return arriveeGardes(salle);
    gardes.destination = salle;
    gardes.arrivee = Date.now() + duree * 1000;
    gardes.minuteur = setTimeout(() => arriveeGardes(salle), duree * 1000);
    afficherSalle(salle);
    journal("info", `Gardes en route — arrivée dans ${duree} s`, salle);
}

function arriveeGardes(salle) {
    clearTimeout(gardes.minuteur);
    gardes.destination = null;
    gardes.position = salle;
    etatsSalles.get(salle).gardes = true;
    afficherSalle(salle);
    afficherActions();
    journal("warn", "Gardes arrivés sur place", salle);
}

// abandonne le trajet en cours ; on considère qu'ils reprennent depuis leur point de départ
function annulerTrajetGardes() {
    const salle = gardes.destination;
    clearTimeout(gardes.minuteur);
    gardes.destination = null;
    afficherSalle(salle);
}

function rappelerGardes() {
    const deployes = salleDesGardes();
    if (gardes.destination) {
        const salle = gardes.destination;
        annulerTrajetGardes();
        journal("info", "Trajet des gardes annulé", salle);
    } else if (deployes) {
        etatsSalles.get(deployes).gardes = false;   // ils restent sur place, au repos
        afficherSalle(deployes);
        journal("info", "Gardes rappelés", deployes);
    }
    afficherActions();
}

// compte à rebours affiché dans la salle visée
setInterval(() => {
    if (gardes.destination) afficherSalle(gardes.destination);
}, 1000);

function secondesRestantes(heure) {
    return Math.max(0, Math.ceil((heure - Date.now()) / 1000));
}

// TECHNICIENS : deux équipes (1 et 2), qui réparent les fuites et les portes forcées.
// - même temps de trajet que les gardes (départ de l'accueil du pod Alpha)
// - sur place, s'il y a une fuite dans la salle, l'équipe la répare en TECH_REPARATION_S secondes
//   (une fuite qui s'ouvre pendant qu'elle est là est prise en charge aussi),
//   puis les portes forcées de la salle, une à une
// - deux équipes dans la même salle se partagent le travail (pas deux fois la même réparation)
// - tant que la fuite n'est pas réparée, rouvrir les portes de la salle la relance
const TECH_REPARATION_S = 10;
const TECH_REPARATION_PORTE_S = 5;   // réparer une porte forcée
const TECH_NB_EQUIPES = 2;
const equipesTech = Array.from({ length: TECH_NB_EQUIPES }, (_, k) => ({
    nom: k + 1,
    position: document.querySelector("#pod-alpha .room"),
    deployes: false,       // sur place dans "position", prête à intervenir
    destination: null,     // salle visée pendant un trajet
    arrivee: 0,
    minuteur: null,
    travail: null,         // réparation en cours : { type: "fuite" | "porte", porte?, fin } (ou null)
}));

// équipe sur place / en route dans une salle (ou undefined)
function equipeTechIci(salle) {
    return equipesTech.find((eq) => eq.deployes && !eq.destination && eq.position === salle);
}
function equipeTechVers(salle) {
    return equipesTech.find((eq) => eq.destination === salle);
}
function equipeTechDisponible(eq) {
    return !eq.deployes && !eq.destination;
}
// équipe à envoyer dans une salle : la plus proche des équipes libres, sinon la plus proche de toutes
function choisirEquipeTech(salle) {
    const libres = equipesTech.filter(equipeTechDisponible);
    const candidates = libres.length ? libres : equipesTech;
    return candidates.reduce((a, b) => (dureeTrajetGardes(b.position, salle) < dureeTrajetGardes(a.position, salle) ? b : a));
}

// nom de la variable de fuite d'une salle (ex : "pod_2_salle1_chute")
function variableFuite(salle) {
    const id = podDeSalle(salle);
    return `pod_${PODS_IDS.indexOf(id) + 1}_salle${clesSallesDuPod(id).indexOf(cleDeSalle(salle)) + 1}_chute`;
}

function envoyerTechniciens(eq, salle) {
    const avant = eq.deployes ? eq.position : eq.destination;
    eq.travail = null;
    if (eq.destination) {
        clearTimeout(eq.minuteur);
        eq.destination = null;
    }
    eq.deployes = false;
    if (avant) afficherSalle(avant);

    const duree = dureeTrajetGardes(eq.position, salle);
    if (duree === 0) return arriveeTechniciens(eq, salle);
    eq.destination = salle;
    eq.arrivee = Date.now() + duree * 1000;
    eq.minuteur = setTimeout(() => arriveeTechniciens(eq, salle), duree * 1000);
    afficherSalle(salle);
    journal("info", `Techniciens ${eq.nom} en route — arrivée dans ${duree} s`, salle);
}

function arriveeTechniciens(eq, salle) {
    clearTimeout(eq.minuteur);
    eq.destination = null;
    eq.position = salle;
    eq.deployes = true;
    journal("info", salleEnFuite(salle) ? `Techniciens ${eq.nom} arrivés — début de la réparation` : `Techniciens ${eq.nom} arrivés sur place`, salle);
    pasTechniciens();
    afficherActions();
}

function rappelerTechniciens(eq) {
    if (eq.destination) {
        const salle = eq.destination;
        clearTimeout(eq.minuteur);
        eq.destination = null;
        afficherSalle(salle);
        journal("info", `Trajet des techniciens ${eq.nom} annulé`, salle);
    } else if (eq.deployes) {
        const salle = eq.position;
        if (eq.travail) journal("warn", `Réparation interrompue — techniciens ${eq.nom} rappelés`, salle);
        else journal("info", `Techniciens ${eq.nom} rappelés`, salle);
        eq.travail = null;
        eq.deployes = false;   // ils restent sur place, au repos
        afficherSalle(salle);
    }
    afficherActions();
}

// chaque seconde : avance les réparations et met à jour les comptes à rebours.
// Sur place, une équipe répare d'abord la fuite de la salle,
// puis une à une les portes forcées de la salle (TECH_REPARATION_PORTE_S chacune).
function pasTechniciens() {
    equipesTech.forEach((eq) => {
        if (eq.destination) afficherSalle(eq.destination);
        if (!eq.deployes) return;
        const salle = eq.position;
        const t = eq.travail;
        // travaux déjà pris par l'autre équipe dans la même salle
        const autres = equipesTech.filter((o) => o !== eq && o.deployes && o.position === salle && o.travail);

        if (!t) {
            if (salleEnFuite(salle) && !autres.some((o) => o.travail.type === "fuite")) {
                eq.travail = { type: "fuite", fin: Date.now() + TECH_REPARATION_S * 1000 };
            } else {
                const porte = (portesDeSalle.get(salle) || []).find((p) =>
                    etatsPortes.get(p)?.forcee && !autres.some((o) => o.travail.porte === p));
                if (porte) {
                    eq.travail = { type: "porte", porte, fin: Date.now() + TECH_REPARATION_PORTE_S * 1000 };
                    journal("info", `Techniciens ${eq.nom} : réparation de la porte ${porte.dataset.label}`, salle);
                }
            }
        } else if (t.type === "fuite" && !salleEnFuite(salle)) {
            eq.travail = null;                         // fuite déjà réparée
        } else if (t.type === "porte" && !etatsPortes.get(t.porte).forcee) {
            eq.travail = null;                         // porte déjà réparée
        } else if (Date.now() >= t.fin) {
            eq.travail = null;
            if (t.type === "fuite") {
                window[variableFuite(salle)] = false;  // journal "Fuite réparée" écrit par le setter
            } else {
                const e = etatsPortes.get(t.porte);
                e.forcee = false;
                e.ouverte = false;                     // réparée, elle redevient une porte fermée
                afficherPorte(t.porte);
                rafraichirFumee();                     // la fumée ne passe plus par cette porte
                journal("info", `Porte ${t.porte.dataset.label} réparée`, salle);
            }
        }
        afficherSalle(salle);
    });
}
setInterval(pasTechniciens, 1000);

// un bouton active l'état dans toutes les salles sélectionnées,
// ou le désactive partout s'il était déjà actif dans toutes
function basculer(cle) {
    if (sallesChoisies.size === 0) return;
    // gardes : une seule équipe, avec un temps de trajet
    if (cle === "gardes") {
        const salle = [...sallesChoisies][0];
        if (etatsSalles.get(salle).gardes || gardes.destination === salle) rappelerGardes();
        else envoyerGardes(salle);
        afficherActions();
        return;
    }
    // techniciens : deux équipes, avec un temps de trajet
    if (cle === "techniciens") {
        const salle = [...sallesChoisies][0];
        const presente = equipeTechIci(salle) || equipeTechVers(salle);
        if (presente) rappelerTechniciens(presente);
        else envoyerTechniciens(choisirEquipeTech(salle), salle);
        afficherActions();
        return;
    }
    const valeur = !tousActifs(cle);
    sallesChoisies.forEach((salle) => {
        if (cle === "enfumee" && !estExposition(salle)) return;   // sécurité : pas de fumée hors exposition
        etatsSalles.get(salle)[cle] = valeur;
        afficherSalle(salle);
        const [niveau, texte] = MESSAGES_ACTIONS[cle][valeur ? 1 : 0];
        journal(niveau, texte, salle);
    });
    // fumée, ou portes verrouillées / rouvertes : la fumée peut changer de salles
    if (cle === "enfumee" || cle === "portesFermees") rafraichirFumee();
    afficherActions();
}
document.querySelectorAll(".door").forEach(afficherPorte);   // état initial des portes
btnPortes.addEventListener("click", () => basculer("portesFermees"));
btnFumee.addEventListener("click", () => basculer("enfumee"));
btnGardes.addEventListener("click", () => basculer("gardes"));
btnTechniciens.addEventListener("click", () => basculer("techniciens"));

// SIMULATION : fuite dans la salle sélectionnée (même effet que pod_X_salleY_chute = true dans la console)
btnSimulerFuite.addEventListener("click", () => {
    const salle = [...sallesChoisies][0];
    if (!salle) return;
    const variable = variableFuite(salle);
    window[variable] = !window[variable];   // le setter écrit le journal et lance la baisse de pression
    afficherActions();
});

// Pression des pods : affiche une valeur en hPa sous forme de kPa dans le bandeau du pod
// (appelée par le setter de pod_X_hpa à chaque changement)
function afficherPression(id, hpa) {
    const conteneur = document.getElementById(`pod-${id}`);
    if (!conteneur) return;
    const etat = conteneur.querySelector(".pod-state");
    const pod = conteneur.querySelector(".pod");
    const kpa = (hpa / 10).toFixed(1);   // 1 kPa = 10 hPa
    const fuite = hpa < SEUIL_FUITE_HPA;

    // journal : seulement quand le pod passe de normal à fuite (ou l'inverse)
    const avant = fuitesPods[id];
    fuitesPods[id] = fuite;
    if (avant !== undefined && avant !== fuite) {
        if (fuite) journal("crit", `Fuite détectée — pod ${nomPodAffiche(id)} à ${kpa} kPa`, null);
        else journal("info", `Pression rétablie — pod ${nomPodAffiche(id)} à ${kpa} kPa`, null);
    }

    etat.textContent = fuite ? `Fuite · ${kpa} kPa` : `${kpa} kPa`;
    etat.classList.toggle("fuite", fuite);
    pod.classList.toggle("pod-breach", fuite);

    // en dessous de 50 kPa : le pod est détruit, fin de partie
    if (hpa < SEUIL_DESTRUCTION_HPA && !partieTerminee) podDetruit(id, kpa);
}

// FIN DE PARTIE : pod détruit -> écran "Viré"

function podDetruit(id, kpa) {
    partieTerminee = true;
    document.getElementById(`pod-${id}`).classList.add("pod-detruit");
    journal("crit", `Pod ${nomPodAffiche(id)} détruit — pression à ${kpa} kPa`, null);

    // arrête les simulations de events.js (intrusions et fuites aléatoires) : il écoute cet événement
    document.dispatchEvent(new CustomEvent("labo:fin-de-partie"));

    // statistiques
    const secondes = Math.floor((Date.now() - debutService) / 1000);
    const volees = document.querySelectorAll(".art.volee").length;
    const total = document.querySelectorAll(".art").length;
    document.getElementById("vire-raison").textContent =
        `Le pod ${nomPodAffiche(id)} a été détruit : sa pression est tombée à ${kpa} kPa.`;
    document.getElementById("vire-duree").textContent =
        `${deuxChiffres(Math.floor(secondes / 60))}:${deuxChiffres(secondes % 60)}`;
    document.getElementById("vire-oeuvres").textContent = `${volees} / ${total}`;

    const ecran = document.getElementById("ecran-vire");
    ecran.hidden = false;
    document.getElementById("btn-recommencer").focus();
}

document.getElementById("btn-recommencer").addEventListener("click", () => location.reload());

journal("info", "Surveillance démarrée — base fermée au public", null);

// pause accessible uniquement dans la console du navigateur (le code est en modules)
Object.assign(window, {
    pause: () => basculerPause(true),
    reprendre: () => basculerPause(false),
});
