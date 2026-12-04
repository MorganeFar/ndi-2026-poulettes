import { readFile, readdir, stat, writeFile, rename } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import http from "node:http";

// Apache lance Node depuis un autre dossier : on se place dans celui du script
process.chdir(fileURLToPath(new URL(".", import.meta.url)));

// Données du musée
const MUSE = JSON.parse(await readFile("../muse.json", "utf-8"));
const GENERATED_DIR = "./generated";

/* ------------------------------------------------------------------ */
/* 1. Outils de recherche dans muse.json                               */
/* ------------------------------------------------------------------ */

// "Salle 1", "salle1", "salle-1" -> "salle1" ; "Réseaux" -> "reseaux"
function normaliser(texte) {
    return texte
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "");
}

function trouverPod(nom) {
    const pod = MUSE.pods.find(
        (p) => normaliser(p.pod_short_name) === normaliser(nom)
    );
    if (!pod) throw new Error(`Pod introuvable : ${nom}`);
    return pod;
}

function trouverSalle(pod, nom) {
    const salle = pod.salles.find(
        (s) => normaliser(s.nom_salle) === normaliser(nom)
    );
    if (!salle) throw new Error(`Salle introuvable : ${nom}`);
    return salle;
}

function trouverOeuvre(salle, nom) {
    const oeuvre = salle.contenu.find(
        (o) => normaliser(o.nom_oeuvre) === normaliser(nom)
    );
    if (!oeuvre) throw new Error(`Œuvre introuvable : ${nom}`);
    return oeuvre;
}

// Cherche le fichier d'une œuvre dans le dossier de la salle.
// "iPhone" trouvera "iphone", "iPhone.txt", "IPHONE.ascii"... (casse et extension ignorées)
async function trouverFichier(dossier, nomOeuvre) {
    let entrees;
    try {
        entrees = await readdir(dossier, { withFileTypes: true });
    } catch {
        throw new Error(`Dossier introuvable : ${dossier}`);
    }

    const cible = normaliser(nomOeuvre);
    const fichier = entrees.find(
        (e) =>
            e.isFile() &&
            (normaliser(e.name) === cible ||
                normaliser(path.parse(e.name).name) === cible)
    );

    if (!fichier) {
        throw new Error(
            `Fichier introuvable pour l'œuvre "${nomOeuvre}" dans ${dossier}`
        );
    }
    return fichier.name;
}

/* ------------------------------------------------------------------ */
/* 2. tree (écrit en JS : même rendu sous Windows et Linux)            */
/* ------------------------------------------------------------------ */

// Affiche l'arborescence de "chemin".
// Si baseUrl est fourni (mode verbose), chaque ligne est suivie de son URL.
async function tree(chemin, baseUrl = null, urlPath = "") {
    const lignes = []; // { texte, url }

    // Chaque segment est encodé : "Salle 1" -> "Salle%201"
    const urlDe = (segments, estDossier) =>
        baseUrl
            ? `${baseUrl}/${segments.map(encodeURIComponent).join("/")}${estDossier ? "/" : ""}`
            : "";

    async function parcourir(dossier, prefixe, segments) {
        const entrees = (await readdir(dossier, { withFileTypes: true })).sort(
            (a, b) => a.name.localeCompare(b.name)
        );

        for (let i = 0; i < entrees.length; i++) {
            const e = entrees[i];
            const dernier = i === entrees.length - 1;
            const segmentsEntree = [...segments, e.name];

            lignes.push({
                texte: prefixe + (dernier ? "\\---" : "+---") +
                    (e.isFile() ? path.parse(e.name).name : e.name),
                url: urlDe(
                    [...segments, e.isFile() ? path.parse(e.name).name : e.name],
                    e.isDirectory()
                )
            });

            if (e.isDirectory()) {
                await parcourir(
                    path.join(dossier, e.name),
                    prefixe + (dernier ? "    " : "|   "),
                    segmentsEntree
                );
            }
        }
    }

    try {
        const infos = await stat(chemin);
        const segments = urlPath.split("/").filter(Boolean);
        if (infos.isDirectory()) {
            await parcourir(chemin, "", segments);
        } else {
            lignes.push({ texte: chemin, url: urlDe(segments, false) });
        }
    } catch {
        throw new Error(`Dossier introuvable : ${chemin}`);
    }

    // Alignement des URL sur une même colonne
    const largeur = Math.max(...lignes.map((l) => l.texte.length));
    return lignes
        .map((l) => (l.url ? l.texte.padEnd(largeur) + "  " + l.url : l.texte))
        .join("\n");
}

/* ------------------------------------------------------------------ */
/* 3. Actions                                                          */
/* ------------------------------------------------------------------ */

// Arborescence des fichiers attendue :
//   <pod_short_name>/<nom_salle>/<fichier de l'œuvre>
// ex. sommet/Salle 1/iphone

// Aucun élément dans l'URL : cat home.txt
async function getHome(verbose = false, baseUrl = null) {
    let res = "";

    // Splash screen
    res += await readFile("./home.txt", "utf-8");

    res += "\n\n";

    // List all generated pods
    res += await tree(
        GENERATED_DIR,
        verbose ? baseUrl : null,
        ""
    );

    return res;
}

// /pod : tree du dossier du pod
async function getPod(nomPod, verbose = false, baseUrl = null) {
    const pod = trouverPod(nomPod);
    let sortie = "";

    if (verbose) {
        sortie += `${pod.pod_name} (pod ${pod.pod_id})\n`;
        sortie += `${pod.salles.length} salle(s)\n\n`;
    }

    sortie += await tree(
        path.join(GENERATED_DIR, pod.pod_short_name),
        verbose ? baseUrl : null,
        pod.pod_short_name
    );
    return sortie;
}

// /pod/salle : tree du dossier de la salle
async function getSalle(nomPod, nomSalle, verbose = false, baseUrl = null) {
    const pod = trouverPod(nomPod);
    const salle = trouverSalle(pod, nomSalle);
    let sortie = "";

    if (verbose) {
        sortie += `${pod.pod_name} > ${salle.nom_salle}\n`;
        sortie += `${salle.contenu.length} œuvre(s) : `;
        sortie += salle.contenu.map((o) => o.nom_oeuvre).join(", ") || "aucune";
        sortie += "\n\n";
    }

    sortie += await tree(
        path.join(GENERATED_DIR, pod.pod_short_name, salle.nom_salle),
        verbose ? baseUrl : null,
        `${pod.pod_short_name}/${salle.nom_salle}`
    );

    return sortie;
}

// /pod/salle/oeuvre : cat du fichier de l'œuvre
async function getOeuvre(nomPod, nomSalle, nomOeuvre, verbose = false, baseUrl = null) {
    const pod = trouverPod(nomPod);
    const salle = trouverSalle(pod, nomSalle);
    const oeuvre = trouverOeuvre(salle, nomOeuvre);

    const dossier = path.join(
        GENERATED_DIR,
        pod.pod_short_name,
        salle.nom_salle
    );

    // Recherche du fichier avec le nom canonique de l'œuvre
    const fichier = await trouverFichier(dossier, oeuvre.nom_oeuvre);

    const contenu = await readFile(
        path.join(dossier, fichier),
        "utf-8"
    );

    let sortie = "";

    if (verbose) {
        sortie += `${pod.pod_name} > ${salle.nom_salle} > ${oeuvre.nom_oeuvre}\n`;

        if (baseUrl) {
            const urlOeuvre = [
                pod.pod_short_name,
                salle.nom_salle,
                path.parse(fichier).name
            ].map(encodeURIComponent).join("/");

            sortie += `URL : ${baseUrl}/${urlOeuvre}\n`;
        }

        sortie += "\n";
    }

    sortie += contenu;
    return sortie;
}


/* ------------------------------------------------------------------ */
/* 4. Routage selon le nombre d'éléments de l'URL                      */
/* ------------------------------------------------------------------ */

async function executer(elements, verbose, baseUrl) {
    const [pod, salle, oeuvre] = elements;

    switch (elements.length) {
        case 0:
            return getHome(verbose, baseUrl);
        case 1:
            return getPod(pod, verbose, baseUrl);
        case 2:
            return getSalle(pod, salle, verbose, baseUrl);
        case 3:
            return getOeuvre(pod, salle, oeuvre, verbose, baseUrl);
        default:
            throw new Error("Trop d'éléments dans l'URL (max : pod/salle/oeuvre)");
    }
}

/* ------------------------------------------------------------------ */
/* 5. Construction du code ASCII retour                                */
/* ------------------------------------------------------------------ */

function construireRetour(texte, largeurFixe = null) {
    texte = texte.replace(/\r/g, "").replace(/\t/g, "    ");

    const lignes = texte.trimEnd().split("\n");

    // Ignore ANSI color escape sequences when calculating width
    const largeurVisible = (ligne) =>
        ligne.replace(/\x1B\[[0-9;]*m/g, "").length;

    const largeur = largeurFixe ??
        Math.max(...lignes.map(largeurVisible));

    const bord = "+" + "-".repeat(largeur + 2) + "+";

    return [
        bord,
        ...lignes.map((ligne) => {
            const longueur = largeurVisible(ligne);
            return `| ${ligne}${" ".repeat(Math.max(0, largeur - longueur))} |`;
        }),
        bord
    ].join("\n");
}

/* ------------------------------------------------------------------ */
/* 6. Traitement d'une requête (partagé par le serveur et la CLI)      */
/* ------------------------------------------------------------------ */

function decoder(segment) {
    try {
        return decodeURIComponent(segment);
    } catch {
        return segment;
    }
}

// chemin : "/sommet/Salle%201/iphone"  ->  texte ASCII prêt à afficher
async function traiter(chemin, verbose, baseUrl) {
    const elements = chemin.split("/").filter(Boolean).map(decoder);

    try {
        const contenu = await executer(elements, verbose, baseUrl);
            
        // Artwork: fixed width of 80 columns
        // Everything else: width calculated automatically
        const largeurFixe = elements.length === 3 ? 80 : null;
            
        return {
            ok: true,
            texte: construireRetour(contenu, largeurFixe)
        };
    } catch (error) {
        return { ok: false, texte: construireRetour("Erreur : " + error.message) };
    }
}

/* ------------------------------------------------------------------ */
/* 7. Livre d'or : /api/livre-dor                                      */
/* ------------------------------------------------------------------ */

//   curl IP/api/livre-dor                                   -> liste encadrée
//   curl --data-urlencode "message=Salut" IP/api/livre-dor  -> ajoute, puis liste à jour
//   fetch avec "Accept: application/json" (le site)         -> liste en JSON

const LIVRE_FICHIER = "./livre-dor.json";
const LIVRE_MAX = 50;         // messages gardés
const LIVRE_AFFICHE = 10;     // messages renvoyés
const MESSAGE_MAX = 140;      // caractères par message
const DELAI_ENTRE_MESSAGES = 10_000; // ms, par IP

// Du plus récent au plus ancien : { date: ISO, message }
let livre = [];
try {
    livre = JSON.parse(await readFile(LIVRE_FICHIER, "utf-8"));
} catch {
    livre = [];
}

const dernierMessageParIp = new Map();

// Retire les couleurs ANSI et les caractères de contrôle, coupe à MESSAGE_MAX
function nettoyerMessage(texte) {
    return Array.from(
        texte
            .replace(/\x1B\[[0-9;?]*[A-Za-z]/g, "")
            .replace(/[\u0000-\u001F\u007F-\u009F]/g, " ")
            .replace(/\s+/g, " ")
            .trim()
    )
        .slice(0, MESSAGE_MAX)
        .join("");
}

function formaterDate(iso) {
    return new Date(iso).toLocaleString("fr-FR", {
        timeZone: "Europe/Paris",
        dateStyle: "short",
        timeStyle: "short"
    });
}

function livreEnTexte(baseUrl) {
    const aide = `Écrire : curl --data-urlencode "message=..." ${baseUrl}/api/livre-dor`;
    if (livre.length === 0) return `Livre d'or\n\nAucun message pour l'instant.\n\n${aide}`;

    const lignes = livre
        .slice(0, LIVRE_AFFICHE)
        .map((e) => `${formaterDate(e.date)}  ${e.message}`);
    return `Livre d'or\n\n${lignes.join("\n")}\n\n${aide}`;
}

async function sauverLivre() {
    await writeFile(LIVRE_FICHIER + ".tmp", JSON.stringify(livre, null, 2));
    await rename(LIVRE_FICHIER + ".tmp", LIVRE_FICHIER);
}

function repondreTexte(res, code, texte) {
    res.writeHead(code, {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store"
    });
    res.end(construireRetour(texte) + "\n");
}

async function livreDor(req, res, corps, baseUrl) {
    if (req.method === "GET" || req.method === "HEAD") {
        if ((req.headers.accept || "").includes("application/json")) {
            res.writeHead(200, {
                "Content-Type": "application/json; charset=utf-8",
                "Cache-Control": "no-store"
            });
            res.end(JSON.stringify(livre.slice(0, LIVRE_AFFICHE)));
            return;
        }
        repondreTexte(res, 200, livreEnTexte(baseUrl));
        return;
    }

    if (req.method !== "POST") {
        repondreTexte(res, 405, "Méthode non autorisée (GET ou POST)");
        return;
    }

    const message = nettoyerMessage(new URLSearchParams(corps).get("message") || "");
    if (!message) {
        repondreTexte(
            res,
            400,
            `Message vide.\n\ncurl --data-urlencode "message=Bonjour !" ${baseUrl}/api/livre-dor`
        );
        return;
    }

    const ip = req.headers["x-real-ip"] || req.socket.remoteAddress;
    const maintenant = Date.now();
    const attente = DELAI_ENTRE_MESSAGES - (maintenant - (dernierMessageParIp.get(ip) || 0));
    if (attente > 0) {
        repondreTexte(res, 429, `Doucement ! Réessaie dans ${Math.ceil(attente / 1000)} s.`);
        return;
    }
    dernierMessageParIp.set(ip, maintenant);

    livre.unshift({ date: new Date(maintenant).toISOString(), message });
    livre.length = Math.min(livre.length, LIVRE_MAX);
    await sauverLivre();

    repondreTexte(res, 201, `✔ Message ajouté\n\n${livreEnTexte(baseUrl)}`);
}

/* ------------------------------------------------------------------ */
/* 8. Serveur HTTP                                                     */
/* ------------------------------------------------------------------ */

const PORT = Number(process.env.PORT) || 3000;
const CORPS_MAX = 2048; // octets

function demarrerServeur(port = PORT) {
    const serveur = http.createServer(async (req, res) => {
        try {
            // Corps de la requête : curl -d "verbose=true", --data-urlencode "message=..."
            let corps = "";
            for await (const morceau of req) {
                corps += morceau;
                if (corps.length > CORPS_MAX) {
                    repondreTexte(res, 413, "Requête trop longue");
                    req.destroy();
                    return;
                }
            }
            const verbose = new URLSearchParams(corps).get("verbose") === "true";

            const chemin = new URL(req.url, "http://localhost").pathname;
            const baseUrl = `http://${req.headers.host}`;

            if (chemin === "/api/livre-dor" || chemin === "/api/livre-dor/") {
                await livreDor(req, res, corps, baseUrl);
                return;
            }

            const { ok, texte } = await traiter(chemin, verbose, baseUrl);

            res.writeHead(ok ? 200 : 404, {
                "Content-Type": "text/plain; charset=utf-8"
            });
            res.end(texte + "\n");
        } catch (error) {
            res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
            res.end(construireRetour("Erreur serveur : " + error.message) + "\n");
        }
    });

    serveur.on("error", (error) => {
        if (error.code === "EADDRINUSE") {
            console.error(`Le port ${port} est déjà utilisé (essaie : $env:PORT=3001; node parseCURL.js)`);
        } else {
            console.error(error.message);
        }
        process.exit(1);
    });

    serveur.listen(port, () => {
        console.log(`Musée disponible sur http://localhost:${port}`);
    });
}

/* ------------------------------------------------------------------ */
/* Point d'entrée                                                      */
/* ------------------------------------------------------------------ */

//   node parseCURL.js                      -> démarre le serveur (port 3000, ou PORT=xxxx)
//   node parseCURL.js /sommet verbose http://localhost:3000
//                                          -> test à la main, sans serveur
async function main() {
    const args = process.argv.slice(2);

    if (args.length === 0) {
        demarrerServeur();
        return;
    }

    const [chemin, option, baseUrl = ""] = args;
    const { texte } = await traiter(chemin, option === "verbose", baseUrl);
    console.log(texte);
}

main();
