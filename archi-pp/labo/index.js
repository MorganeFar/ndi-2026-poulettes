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


//pression atmosphérique
var pod_1_hpa = 1013;
var pod_2_hpa = 1013;
var pod_3_hpa = 1013;
var pod_4_hpa = 1013;
var pod_5_hpa = 1013;

//presence objets
var pod_1_obj_1 = true;
var pod_1_obj_2 = true;


//actionneurs



//INTÉRATIONS