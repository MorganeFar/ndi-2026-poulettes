// MASCOTTE : la poule gardienne
// Elle se tient en bas à gauche de l'écran principal, par-dessus la page, et change d'animation
// selon les événements du journal. Elle ne se déplace jamais d'elle-même : seuls les GIF de
// marche la font bouger (la poule traverse son propre cadre dans l'animation). Les GIF sont dans ce dossier (mascotte/), tous en
// 100 × 100 px avec la poule à la même échelle et les pattes sur la même ligne :
// il suffit de les afficher à la même taille pour qu'elle ne bouge pas en changeant de GIF.
//
//   poule-se-presente.gif             présentation, à l'ouverture de la page
//   poule-gardien-animee.gif          au calme (par défaut)
//   ennui, quand c'est calme depuis un moment (entre MASCOTTE_ENNUI_S[0] et [1] secondes) :
//     une petite séquence de 1 à 3 animations tirées au hasard parmi MASCOTTE_ENNUIS
//     (ennui, marche, vol, tourne, interpelle), jouées 1 ou 2 fois,
//     parfois en miroir (la poule part de l'autre côté)
//   poule-interpelle.gif              avertissement (porte forcée, mouvement, fumée…)
//   poule-gardien-enervee.gif         événement critique (vol, effraction…)
//   alerte-fuite-pod-<pod>.gif        fuite dans un pod (alpha, beta, gamma, delta, epsilon)
//   alerte-intrusion-pod-<pod>.gif    intrusion dans un pod (alpha, beta, gamma, delta, epsilon)
//   poule-tourne.gif                  bonne nouvelle (cambrioleurs arrêtés, fuite réparée…)
//   poule-vole-vers-toi.gif           pod détruit : écran "Viré"
//   poule-pond-un-easter-egg.gif      easter egg : 20 clics successifs sur la poule
//
// Module : s'abonne au journal de index.js (ecouterJournal) pour réagir à chaque événement.

import { ecouterJournal } from "../index.js";
import { crier } from "./sons.js";

const MASCOTTE_TAILLE = 200;     // affichage en px : GIF de 100 px agrandis x2 (net en pixel art)
const MASCOTTE_DUREE_S = 5;      // durée d'une réaction avant le retour au calme
const MASCOTTE_ENNUI_S = [12, 30];   // calme depuis un temps tiré entre 12 et 30 s : elle s'ennuie
const MASCOTTE_ENNUI_S_INSUPPORTABLE = [2, 6];   // niveau "insupportable" : presque sans pause

// niveau d'interaction, réglé par les boutons au survol de la poule :
//   aucun : reste calme, ne réagit à rien, ne s'ennuie pas
//   normal : comportement habituel
//   insupportable : réagit à tous les événements (même les infos) et s'ennuie sans arrêt
let niveauInteraction = "normal";

// RÉGLAGE DE LA POULE, gardé d'une visite à l'autre dans un seul cookie "musee_labo_mascotte"
// (préfixé par la destination pour ne pas gêner les pods, qui partagent l'origine), valable 1 an, SameSite=Lax.
// Valeur : le niveau, de 0 (silencieuse) à 2 (bruyante) : 0 = aucun, 1 = normal, 2 = insupportable.
const MASCOTTE_COOKIE = "musee_labo_mascotte";
const MASCOTTE_COOKIE_DUREE_S = 365 * 24 * 3600;
const MASCOTTE_NIVEAUX_VALIDES = ["aucun", "normal", "insupportable"];   // indice = valeur du cookie

function lireCookie(nom) {
    const ligne = document.cookie.split("; ").find((c) => c.startsWith(`${nom}=`));
    return ligne ? ligne.slice(nom.length + 1) : null;
}
function ecrireCookie(nom, valeur) {
    document.cookie = `${nom}=${valeur}; max-age=${MASCOTTE_COOKIE_DUREE_S}; path=/; SameSite=Lax`;
}
// "0" / "1" / "2" -> nom du niveau (ou undefined si absent ou invalide)
const niveauDuChiffre = (chiffre) => (/^[012]$/.test(chiffre ?? "") ? MASCOTTE_NIVEAUX_VALIDES[Number(chiffre)] : undefined);

function lireReglages() {
    return { niveau: niveauDuChiffre(lireCookie(MASCOTTE_COOKIE)) };
}
function enregistrerReglages() {
    ecrireCookie(MASCOTTE_COOKIE, MASCOTTE_NIVEAUX_VALIDES.indexOf(niveauInteraction));
}
// ancien second cookie (niveau d'avant le mode muet) : supprimé
document.cookie = "musee_labo_mascotte_avant_mute=; max-age=0; path=/";

// au chargement : on reprend le niveau enregistré s'il est valide
const reglagesEnregistres = lireReglages();
if (MASCOTTE_NIVEAUX_VALIDES.includes(reglagesEnregistres.niveau)) niveauInteraction = reglagesEnregistres.niveau;
// niveau à retrouver quand on enlève le mode muet (touche M) : gardé pendant la visite seulement ;
// si la page s'ouvre en mode muet, M ramène au niveau normal
let niveauAvantMute = niveauInteraction === "aucun" ? "normal" : niveauInteraction;

// animations d'ennui : jouées une fois (durée d'une boucle du GIF, ou deux si elle est courte),
// puis retour au calme ; jamais deux fois la même de suite
// animations d'ennui : durée d'une boucle du GIF ; poids = fréquence relative ;
// miroir = peut être jouée retournée (la poule part vers la gauche) ; boucles = 1 ou 2 au hasard jusqu'à ce maximum
const MASCOTTE_ENNUIS = [
    { gif: "poule-ennui.gif", duree: 5.4, poids: 3, miroir: true, boucles: 2 },
    { gif: "poule-marche.gif", duree: 6.8, poids: 3, miroir: true, boucles: 1 },
    { gif: "poule-vole-vers-toi.gif", duree: 5.6, poids: 2, miroir: false, boucles: 1 },
    { gif: "poule-tourne.gif", duree: 2.9, poids: 2, miroir: true, boucles: 3 },
    { gif: "poule-interpelle.gif", duree: 3.6, poids: 1, miroir: true, boucles: 1 },
];
const MASCOTTE_ENNUI_ETAPES_MAX = 3;   // une séquence d'ennui enchaîne 1 à 3 animations
let dernierEnnui = null;
let suiteEnnui = [];                   // étapes restantes de la séquence en cours

// GIF de chaque état et durée d'affichage (au moins une boucle complète du GIF)
const MASCOTTE_ETATS = {
    presentation: { gif: "poule-se-presente.gif", duree: 7.2 },
    repos: { gif: "poule-gardien-animee.gif" },
    ennui: { gif: "poule-ennui.gif" },   // GIF et durée choisis dans MASCOTTE_ENNUIS
    attention: { gif: "poule-interpelle.gif", duree: MASCOTTE_DUREE_S },
    alerte: { gif: "poule-gardien-enervee.gif", duree: MASCOTTE_DUREE_S },
    content: { gif: "poule-tourne.gif", duree: MASCOTTE_DUREE_S },
    oeuf: { gif: "poule-pond-un-easter-egg.gif", duree: 6.4 },
    caresse: { gif: "poule-gardien-animee.gif", duree: 3 },   // on s'est occupé d'elle : contente, puis calme
    fin: { gif: "poule-vole-vers-toi.gif" },
};
const MASCOTTE_PODS_GIFS = ["alpha", "beta", "gamma", "delta", "epsilon"];   // un GIF de fuite et d'intrusion par pod

// mots qui rendent la mascotte contente (dans un événement "info")
const MASCOTTE_BONNES_NOUVELLES = ["arrêtée", "réparée", "contenue", "rétablie", "récupérée"];
// noms de pods tels qu'écrits dans le journal -> id
const MASCOTTE_PODS = { alpha: "alpha", "bêta": "beta", beta: "beta", gamma: "gamma", delta: "delta", epsilon: "epsilon" };

// ---------- élément ----------
// #mascotte : conteneur (laisse passer les clics) avec
//   - la poule, un bouton (cliquer : attention / easter egg)
//   - au survol de la poule, 3 boutons à icônes pour régler son niveau d'interaction
const ICONE_HP = '<path d="M11 5 6 9H3v6h3l5 4z"/>';   // haut-parleur
const NIVEAUX_INTERACTION = [
    { id: "aucun", nom: "Mascotte silencieuse : aucune réaction (touche M)",
      icone: ICONE_HP + '<path d="m16 9 5 6M21 9l-5 6"/>' },
    { id: "normal", nom: "Mascotte normale",
      icone: ICONE_HP + '<path d="M15.5 8.5a5 5 0 0 1 0 7"/>' },
    { id: "insupportable", nom: "Mascotte insupportable : réagit à tout, s'ennuie sans arrêt",
      icone: ICONE_HP + '<path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>' },
];

const mascotte = document.createElement("div");
mascotte.id = "mascotte";
mascotte.innerHTML = `
    <div class="mascotte-niveaux" role="group" aria-label="Niveau d'interaction de la mascotte">
        ${NIVEAUX_INTERACTION.map((n) => `
            <button type="button" class="mascotte-niveau" data-niveau="${n.id}" aria-label="${n.nom}" title="${n.nom}" aria-pressed="false">
                <svg viewBox="0 0 24 24" aria-hidden="true">${n.icone}</svg>
            </button>`).join("")}
    </div>
    <button type="button" class="mascotte-poule" title="Poule gardienne">
        <img class="mascotte-image" alt="Poule gardienne, mascotte du poste de sécurité" width="${MASCOTTE_TAILLE}" height="${MASCOTTE_TAILLE}">
    </button>
`;
document.body.append(mascotte);
const mascottePoule = mascotte.querySelector(".mascotte-poule");

// styles indispensables au placement, posés ici pour ne pas dépendre de st.css
// (si la feuille n'est pas recompilée, la poule finirait sous la page, hors de l'écran)
Object.assign(mascotte.style, {
    position: "fixed", left: "0", top: "0", zIndex: "50",
    width: `${MASCOTTE_TAILLE}px`, height: `${MASCOTTE_TAILLE}px`,
    lineHeight: "0", pointerEvents: "none",
});
Object.assign(mascottePoule.style, {
    padding: "0", margin: "0", border: "none", background: "transparent", appearance: "none",
});
Object.assign(mascotte.querySelector(".mascotte-image").style, {
    display: "block", width: `${MASCOTTE_TAILLE}px`, height: `${MASCOTTE_TAILLE}px`,
    imageRendering: "pixelated", pointerEvents: "none",
});

const mascotteImage = mascotte.querySelector(".mascotte-image");
let mascotteMinuteur = null;
let mascotteFigee = false;   // fin de partie : plus de changement

// GIF manquant : on garde la place plutôt qu'une image cassée
mascotteImage.addEventListener("error", () => mascotte.classList.add("sans-image"));
mascotteImage.addEventListener("load", () => mascotte.classList.remove("sans-image"));

// etat : une clé de MASCOTTE_ETATS ; gif / duree : pour remplacer ceux de l'état
// (alertes propres à un pod, animations d'ennui)
function animerMascotte(etat, gif = MASCOTTE_ETATS[etat].gif, duree = MASCOTTE_ETATS[etat].duree) {
    if (mascotteFigee) return;
    mascotte.dataset.animation = etat;
    // chemin relatif au module (new URL + import.meta.url) : Vite copie les GIF dans le build
    const src = new URL(`./${gif}`, import.meta.url).href;
    if (mascotteImage.src !== src) mascotteImage.src = src;
    jouerSon(etat, gif);

    clearTimeout(mascotteMinuteur);
    // hors ennui : plus de séquence en cours, poule de nouveau tournée vers la droite
    if (etat !== "ennui") {
        suiteEnnui = [];
        retournerMascotte(false);
    }
    // présentation : au-dessus du tutoriel affiché à l'ouverture
    mascotte.style.zIndex = etat === "presentation" ? "95" : "50";
    if (etat === "fin") {
        mascotteFigee = true;
    } else if (etat === "repos") {
        if (niveauInteraction === "aucun") return;   // silencieuse : ne s'ennuie pas
        const [min, max] = niveauInteraction === "insupportable" ? MASCOTTE_ENNUI_S_INSUPPORTABLE : MASCOTTE_ENNUI_S;
        mascotteMinuteur = setTimeout(sEnnuyer, (min + Math.random() * (max - min)) * 1000);
    } else if (etat === "ennui") {
        // étape suivante de la séquence, ou retour au calme
        mascotteMinuteur = setTimeout(() => (suiteEnnui.length ? jouerEtapeEnnui() : animerMascotte("repos")), duree * 1000);
    } else if (duree) {
        mascotteMinuteur = setTimeout(() => animerMascotte("repos"), duree * 1000);
    }
}

// calme depuis un moment : une animation d'ennui au hasard (différente de la précédente)
// tirage pondéré d'une animation d'ennui, différente de la précédente
function tirerEnnui() {
    const choix = MASCOTTE_ENNUIS.filter((a) => a !== dernierEnnui);
    let r = Math.random() * choix.reduce((t, a) => t + a.poids, 0);
    const anim = choix.find((a) => (r -= a.poids) < 0) || choix[0];
    dernierEnnui = anim;
    return anim;
}

// retourne la poule (miroir horizontal) ; la zone cliquable suit (classe vers-la-gauche)
function retournerMascotte(miroir) {
    mascotteImage.style.transform = miroir ? "scaleX(-1)" : "";
    mascotte.classList.toggle("vers-la-gauche", miroir);
}

// calme depuis un moment : prépare une séquence de 1 à 3 animations d'ennui
function sEnnuyer() {
    const max = niveauInteraction === "insupportable" ? MASCOTTE_ENNUI_ETAPES_MAX + 2 : MASCOTTE_ENNUI_ETAPES_MAX;
    const nb = 1 + Math.floor(Math.random() * max);
    suiteEnnui = [];
    for (let k = 0; k < nb; k++) {
        const anim = tirerEnnui();
        suiteEnnui.push({
            gif: anim.gif,
            duree: anim.duree * (1 + Math.floor(Math.random() * anim.boucles)),   // 1 à "boucles" fois
            miroir: anim.miroir && Math.random() < 0.5,
        });
    }
    jouerEtapeEnnui();
}

function jouerEtapeEnnui() {
    const etape = suiteEnnui.shift();
    retournerMascotte(etape.miroir);
    animerMascotte("ennui", etape.gif, etape.duree);
}

// ---------- sons ----------
// cri joué à chaque changement d'animation (mascotte/sons.js, gloussements synthétisés).
// Muette au niveau "aucun" (touche M) ; au niveau "normal", elle glousse 1 fois sur 3 quand elle s'ennuie ;
// au niveau "insupportable", à chaque fois.
const MASCOTTE_SONS = {
    presentation: "glousse",
    attention: "interpelle",
    alerte: "alerte",
    content: "content",
    caresse: "content",
    oeuf: "oeuf",
    fin: "triste",
    ennui: "glousse",
};
function jouerSon(etat, gif) {
    if (niveauInteraction === "aucun" && etat !== "fin") return;
    if (etat === "ennui" && niveauInteraction === "normal" && Math.random() > 1 / 3) return;
    // poule énervée (alerte critique sans GIF propre au pod : vol, effraction…) : cri énervé
    if (gif === MASCOTTE_ETATS.alerte.gif) return crier("enervee");
    if (MASCOTTE_SONS[etat]) crier(MASCOTTE_SONS[etat]);
}

// ---------- réactions au journal ----------
// priorité : une réaction n'est pas remplacée par une moins grave tant qu'elle est affichée
const MASCOTTE_PRIORITE = { repos: 0, ennui: 0, caresse: 0, oeuf: 0, content: 1, attention: 2, presentation: 3, alerte: 3, fin: 4 };

// pod concerné par un événement : celui de la salle, sinon "pod Gamma" dans le texte
function podDeLEvenement(texte, salle) {
    if (salle) return salle.closest(".pod-container").id.replace("pod-", "");
    const m = texte.toLowerCase().match(/pod (alpha|bêta|beta|gamma|delta|epsilon)/);
    return m ? MASCOTTE_PODS[m[1]] : null;
}

// renvoie [etat, gif] pour un événement, ou null si la mascotte ne réagit pas
function reactionMascotte(niveau, texte, salle) {
    const t = texte.toLowerCase();
    const pod = podDeLEvenement(texte, salle);
    const podConnu = MASCOTTE_PODS_GIFS.includes(pod);

    if (t.includes("détruit")) return ["fin"];
    if (niveau === "crit") {
        if (podConnu && /brèche|fuite détectée|fuite de nouveau|dépressurisation/.test(t)) {
            return ["alerte", `alerte-fuite-pod-${pod}.gif`];
        }
        if (podConnu && /intrusion/.test(t)) {
            return ["alerte", `alerte-intrusion-pod-${pod}.gif`];
        }
        return ["alerte"];
    }
    if (niveau === "warn") return ["attention"];
    if (MASCOTTE_BONNES_NOUVELLES.some((mot) => t.includes(mot))) return ["content"];
    return null;   // info ordinaire : pas de réaction
}

ecouterJournal((niveau, texte, salle) => {
    if (niveauInteraction === "aucun" && !/détruit/i.test(texte)) return;   // silencieuse (sauf fin de partie)
    let reaction = reactionMascotte(niveau, texte, salle);
    if (!reaction && niveauInteraction === "insupportable") reaction = ["attention"];   // réagit à tout
    if (!reaction) return;
    const actuel = mascotte.dataset.animation || "repos";
    if (MASCOTTE_PRIORITE[reaction[0]] >= MASCOTTE_PRIORITE[actuel]) animerMascotte(...reaction);
});

// ---------- easter egg ----------
// 20 clics successifs sur la poule (moins de 1,5 s entre deux clics) : elle pond un œuf.
// Une pause plus longue remet le compte à zéro. Seulement au calme (pas pendant une alerte).
const OEUF_CLICS = 20;
const OEUF_DELAI_MS = 1500;
let oeufCompte = 0;
let oeufDernierClic = 0;

mascottePoule.addEventListener("click", () => {
    donnerDeLAttention();
    const maintenant = Date.now();
    oeufCompte = maintenant - oeufDernierClic <= OEUF_DELAI_MS ? oeufCompte + 1 : 1;
    oeufDernierClic = maintenant;
    if (oeufCompte < OEUF_CLICS) return;

    oeufCompte = 0;
    const actuel = mascotte.dataset.animation || "repos";
    if (MASCOTTE_PRIORITE[actuel] === 0) animerMascotte("oeuf");
});

// ---------- attention ----------
// La poule s'ennuie (animation d'ennui en cours) : un clic lui donne de l'attention,
// elle arrête de s'ennuyer, redevient attentive et reprend sa garde.
// Au calme, un clic repousse aussi son prochain ennui (on s'occupe d'elle).
function donnerDeLAttention() {
    const actuel = mascotte.dataset.animation || "repos";
    if (actuel === "ennui") {
        animerMascotte("caresse");
    } else if (actuel === "repos" || actuel === "caresse") {
        animerMascotte("repos");   // relance le délai avant le prochain ennui
    }
}

// la poule annonce qu'elle s'ennuie (infobulle) : invitation à cliquer
const mascotteTitreObserveur = new MutationObserver(() => {
    mascottePoule.title = mascotte.dataset.animation === "ennui"
        ? "La poule s'ennuie : cliquez pour lui donner de l'attention"
        : "Poule gardienne";
});
mascotteTitreObserveur.observe(mascotte, { attributes: true, attributeFilter: ["data-animation"] });

// ---------- boutons de niveau d'interaction ----------
const boutonsNiveau = [...mascotte.querySelectorAll(".mascotte-niveau")];

function choisirNiveau(id) {
    if (id !== "aucun") niveauAvantMute = id;
    niveauInteraction = id;
    enregistrerReglages();
    boutonsNiveau.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.niveau === id)));
    // repart du calme pour appliquer le nouveau rythme (sauf pendant une alerte)
    const actuel = mascotte.dataset.animation || "repos";
    if (MASCOTTE_PRIORITE[actuel] === 0) animerMascotte("repos");
}
boutonsNiveau.forEach((b) => b.addEventListener("click", () => choisirNiveau(b.dataset.niveau)));
boutonsNiveau.find((b) => b.dataset.niveau === niveauInteraction).setAttribute("aria-pressed", "true");

// touche M : mode muet (niveau "aucun") <-> niveau d'avant, enregistré comme les boutons.
// Ignorée avec Ctrl / Cmd / Alt (raccourcis du navigateur) et pendant une saisie de texte.
document.addEventListener("keydown", (e) => {
    if (e.key !== "m" && e.key !== "M") return;
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const cible = e.target;
    if (cible.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(cible.tagName)) return;
    choisirNiveau(niveauInteraction === "aucun" ? niveauAvantMute : "aucun");
});

// ---------- place sur l'écran ----------
// En bas à gauche de l'écran principal (#main), limité à la partie visible de la fenêtre
// (clientWidth/clientHeight : sans les barres de défilement).
// À gauche, c'est le bord du cadre qui est aligné, pas la poule : dans la présentation et la marche,
// la poule va jusqu'au bord gauche de son GIF (x = 0), plus loin que sa place habituelle (x = 26).
// En bas, ce sont les pattes (ligne y = 98 dans le GIF, agrandie x2) qui sont alignées.
const MASCOTTE_PATTES = 196;
const MASCOTTE_MARGE = 16;   // écart avec le bord de l'écran principal

function placerMascotte() {
    const ecran = document.getElementById("main").getBoundingClientRect();
    const gauche = Math.max(ecran.left, 0);
    const bas = Math.min(ecran.bottom, document.documentElement.clientHeight);
    const x = gauche + MASCOTTE_MARGE;
    const y = bas - MASCOTTE_MARGE - MASCOTTE_PATTES;
    mascotte.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
}

// fenêtre redimensionnée : la poule reste à sa place
window.addEventListener("resize", placerMascotte);
placerMascotte();

// à l'ouverture de la page : la poule se présente, puis passe au calme
animerMascotte("presentation");
