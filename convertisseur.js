import fs from 'fs';
import path from 'path';

// --- CONFIGURATION ---
const SEPARATOR = ','; // Change en ';' si tes colonnes se mélangent
const CSV_FOLDER = './csv_data'; // Le dossier où tu mets tous tes CSV
// ---------------------

// On prépare les deux objets globaux
const base2J = {};
const base4J = {};

// Fonctions de formatage
const formatValue = (val) => {
  if (!val || val.trim() === '') return '-';
  return val.replace(/p/g, '+').replace(/j/g, '-').trim();
};

const formatSequence = (seq) => {
  if (!seq) return "";
  return seq
    .toString()
    .toUpperCase()      // On met tout en majuscules pour éviter p vs P
    .replace(/T/g, '♣')
    .replace(/K/g, '♦')
    .replace(/C/g, '♥')
    .replace(/P/g, '♠')  // Plus simple : on remplace tous les P par ♠
    .replace(/\./g, '-') // On transforme les points en tirets
    .trim();
};
// Vérifier si le dossier existe, sinon on le crée pour éviter une erreur
if (!fs.existsSync(CSV_FOLDER)){
    fs.mkdirSync(CSV_FOLDER);
    console.log(`📁 Dossier '${CSV_FOLDER}' créé ! Mets tes fichiers CSV dedans et relance le script.`);
    process.exit();
}

// Lister tous les fichiers .csv dans le dossier
const files = fs.readdirSync(CSV_FOLDER).filter(file => file.endsWith('.csv'));

if (files.length === 0) {
    console.log(`⚠️ Aucun fichier .csv trouvé dans le dossier '${CSV_FOLDER}'.`);
    process.exit();
}

console.log(`🔍 Trouvé ${files.length} fichier(s) CSV. Début de la fusion...`);

// Boucler sur chaque fichier trouvé
files.forEach(file => {
    const filePath = path.join(CSV_FOLDER, file);
    const csvData = fs.readFileSync(filePath, 'utf8');
    const lines = csvData.split('\n');

    console.log(`   Lecture de : ${file} (${lines.length - 1} lignes)`);

    for (let i = 1; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue; 

        const parts = line.split(SEPARATOR);

        if (parts.length === 1 && line.includes(';')) {
            console.log(`   ⚠️ Ligne ignorée dans ${file} : Mauvais séparateur. Mettre SEPARATOR = ';' ?`);
            continue;
        }

        const modeStr = parts[0] ? parts[0].trim() : '';
        const seq = parts[1];
        const honneur = parts[2];
        const trefle = parts[3];
        const carreau = parts[4];
        const coeur = parts[5];
        const pique = parts[6];
        const description = parts[8] || parts[7] || ''; 

        if (!seq) continue;

        const realSequence = formatSequence(seq);
        const dataObj = {
            h: formatValue(honneur),
            dist: {
                '♣': formatValue(trefle),
                '♦': formatValue(carreau),
                '♥': formatValue(coeur),
                '♠': formatValue(pique)
            },
            desc: description.trim()
        };

        const goesTo2 = modeStr === '2' || modeStr === '' || modeStr.toLowerCase().includes('tous');
        const goesTo4 = modeStr === '4' || modeStr === '' || modeStr.toLowerCase().includes('tous');

        if (goesTo2) base2J[realSequence] = dataObj;
        if (goesTo4) base4J[realSequence] = dataObj;
    }
});

// Générer le fichier final dans ton dossier src/
const outputCode = `// Fichier généré automatiquement depuis tes fichiers CSV

export const sefDatabase2Players = ${JSON.stringify(base2J, null, 2)};

export const sefDatabase4Players = ${JSON.stringify(base4J, null, 2)};
`;

fs.writeFileSync('./src/database_export.js', outputCode, 'utf8');

console.log('✅ Fusion et conversion terminées avec succès ! Le fichier ./src/database_export.js est à jour.');