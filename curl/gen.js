
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");

const DATA_PATH = path.join(__dirname, "../muse.json");
const OUTPUT_DIR = path.join(__dirname, "generated");

const ASCII_CHARS = "@%#*+=-:. ";
const ASCII_WIDTH = 80;

// Convert an image into ASCII art
async function imageToAscii(imagePath) {
    const { data, info } = await sharp(imagePath)
        .resize({
            width: ASCII_WIDTH,
            withoutEnlargement: true
        })
        .greyscale()
        .raw()
        .toBuffer({ resolveWithObject: true });

    const lines = [];

    for (let y = 0; y < info.height; y++) {
        let line = "";

        for (let x = 0; x < info.width; x++) {
            const pixel = data[y * info.width + x];

            const index = Math.floor(
                (pixel / 255) * (ASCII_CHARS.length - 1)
            );

            line += ASCII_CHARS[index];
        }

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
