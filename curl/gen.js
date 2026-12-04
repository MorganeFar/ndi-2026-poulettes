const fs = require("fs");
const path = require("path");
const sharp = require("sharp");

const DATA_PATH = path.join(__dirname, "../muse.json");
const OUTPUT_DIR = path.join(__dirname, "generated");

const ASCII_CHARS = "@%#*+=-:. ";
const ASCII_WIDTH = 80;

// Mode de couleur (variable d'environnement ASCII_COLOR) :
//   "truecolor" : couleurs 24 bits, fidèles à l'image (par défaut)
//   "256"       : palette de 256 couleurs, pour les terminaux plus anciens
//   "none"      : pas de couleur (comme avant)
const COLOR_MODE = (process.env.ASCII_COLOR || "truecolor").toLowerCase();
const RESET = "\x1b[0m";

// Code ANSI de la couleur de texte correspondant à un pixel RVB
function couleurAnsi(r, g, b) {
    if (COLOR_MODE === "256") {
        // Cube de couleurs 6x6x6 (codes 16 à 231)
        const niveau = (v) => Math.round((v / 255) * 5);
        return `\x1b[38;5;${16 + 36 * niveau(r) + 6 * niveau(g) + niveau(b)}m`;
    }
    return `\x1b[38;2;${r};${g};${b}m`;
}

// Convert an image into colored ASCII art
async function imageToAscii(imagePath) {
    const { data, info } = await sharp(imagePath)
        .resize({
            width: ASCII_WIDTH,
            withoutEnlargement: true
        })
        .flatten({ background: "#000000" }) // transparence -> fond noir
        .toColourspace("srgb")
        .raw()
        .toBuffer({ resolveWithObject: true });

    const colore = COLOR_MODE !== "none";
    const lines = [];

    for (let y = 0; y < info.height; y++) {
        let line = "";
        let derniereCouleur = null;

        for (let x = 0; x < info.width; x++) {
            const i = (y * info.width + x) * info.channels;
            const r = data[i];
            const g = info.channels >= 3 ? data[i + 1] : r;
            const b = info.channels >= 3 ? data[i + 2] : r;

            // Luminosité du pixel (0 à 255) : elle choisit le caractère
            const pixel = 0.299 * r + 0.587 * g + 0.114 * b;

            const index = Math.floor(
                (pixel / 255) * (ASCII_CHARS.length - 1)
            );
            const caractere = ASCII_CHARS[index];

            // La couleur du pixel colore le caractère (inutile pour une espace,
            // et on ne répète le code que quand la couleur change)
            if (colore && caractere !== " ") {
                const couleur = couleurAnsi(r, g, b);
                if (couleur !== derniereCouleur) {
                    line += couleur;
                    derniereCouleur = couleur;
                }
            }

            line += caractere;
        }

        if (derniereCouleur !== null) line += RESET;
        lines.push(line);
    }

    return lines.join("\n");
}

function wrapText(text, width = 80) {
    return text
        .split("\n")
        .map(paragraph => {
            const words = paragraph.split(/\s+/);
            const lines = [];
            let line = "";

            for (const word of words) {
                if (line && (line + " " + word).length > width) {
                    lines.push(line);
                    line = word;
                } else {
                    line += (line ? " " : "") + word;
                }
            }

            if (line) lines.push(line);

            return lines.join("\n");
        })
        .join("\n");
}

// Generate an artwork text file
async function generateOeuvre(pod, salle, oeuvre, sallePath) {
    const outputPath = path.join(
        sallePath,
        `${oeuvre.nom_oeuvre}.txt`
    );

    const imagePath = path.resolve(
        path.dirname(DATA_PATH),
        oeuvre.visuel
    );

    let ascii = "";

    try {
        ascii = await imageToAscii(imagePath);
    } catch (error) {
        console.error(
            `Unable to convert image for "${oeuvre.nom_oeuvre}":`,
            error.message
        );

        ascii = "[Image unavailable]";
    }

    const content = [
        ascii,
        "",
        wrapText(oeuvre.nom_oeuvre, 80),
        "",
        wrapText(oeuvre.description, 80)
    ].join("\n");

    fs.writeFileSync(outputPath, content, "utf8");

    console.log(`Generated: ${outputPath}`);
}

// Generate a salle directory and its artworks
async function generateSalle(pod, salle, podPath) {
    const sallePath = path.join(podPath, salle.nom_salle);

    fs.mkdirSync(sallePath, { recursive: true });

    for (const oeuvre of salle.contenu) {
        await generateOeuvre(pod, salle, oeuvre, sallePath);
    }
}

// Generate a pod directory and its salles
async function generatePod(pod) {
    const podPath = path.join(
        OUTPUT_DIR,
        pod.pod_short_name
    );

    fs.mkdirSync(podPath, { recursive: true });

    for (const salle of pod.salles) {
        await generateSalle(pod, salle, podPath);
    }
}

// Main generator
async function generate() {
    const data = JSON.parse(
        fs.readFileSync(DATA_PATH, "utf8")
    );

    fs.mkdirSync(OUTPUT_DIR, { recursive: true });

    for (const pod of data.pods) {
        await generatePod(pod);
    }

    console.log("\nGeneration complete!");
}

generate().catch(console.error);