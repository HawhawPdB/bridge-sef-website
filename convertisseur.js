import fs from 'fs';
import path from 'path';

// --- CONFIGURATION ---
const CSV_ROOT_FOLDER = './csv_data'; 
const OUTPUT_FILE = './src/database_export.js';
const SEPARATOR = ','; 
// ---------------------

const base2J = {};
const base4J = {};

// 1. GESTION DES VIRGULES DANS LE TEXTE (Guillemets Excel)
const splitCsvLine = (line) => {
  const result = [];
  let cur = '';
  let inQuotes = false;
  for (let char of line) {
    if (char === '"') inQuotes = !inQuotes;
    else if (char === SEPARATOR && !inQuotes) {
      result.push(cur);
      cur = '';
    } else cur += char;
  }
  result.push(cur);
  return result;
};

// 2. RECHERCHE RÉCURSIVE DES FICHIERS
const getAllCsvFiles = (dirPath, arrayOfFiles = []) => {
  const files = fs.readdirSync(dirPath);
  files.forEach((file) => {
    const fullPath = path.join(dirPath, file);
    if (fs.statSync(fullPath).isDirectory()) {
      arrayOfFiles = getAllCsvFiles(fullPath, arrayOfFiles);
    } else if (file.endsWith('.csv')) {
      arrayOfFiles.push(fullPath);
    }
  });
  return arrayOfFiles;
};

// 3. NETTOYAGE DES VALEURS (Accents & Symboles)
const formatValue = (val) => {
  if (!val || val.trim() === '') return '-';
  return val.replace(/"/g, '').replace(/p/g, '+').replace(/j/g, '-').trim();
};

// 4. PROTECTION DE "PASSE" ET FORMATAGE SÉQUENCE
const formatSequence = (seq) => {
  if (!seq) return "";
  return seq
    .toString()
    .replace(/passe/gi, '@@@') // Protège Passe, PASSE, passe...
    .toUpperCase()
    .replace(/T/g, '♣')
    .replace(/K/g, '♦')
    .replace(/C/g, '♥')
    .replace(/P/g, '♠')
    .replace(/@@@/g, 'PASSE') // Remet en PASSE propre
    .replace(/\./g, '-') 
    .replace(/"/g, '')
    .trim();
};

// --- EXÉCUTION ---

if (!fs.existsSync(CSV_ROOT_FOLDER)) {
  console.error(`❌ Dossier '${CSV_ROOT_FOLDER}' introuvable.`);
  process.exit();
}

const allFiles = getAllCsvFiles(CSV_ROOT_FOLDER);
console.log(`🔍 ${allFiles.length} fichiers trouvés. Fusion en cours...`);

allFiles.forEach(filePath => {
  // 💡 L'astuce pour les accents : lire en 'latin1' (format Excel Windows)
  const buffer = fs.readFileSync(filePath);
  const fileContent = buffer.toString('latin1'); 
  
  const lines = fileContent.split(/\r?\n/);
  console.log(`   📖 Lecture : ${path.basename(filePath)}`);

  lines.forEach((line, index) => {
    if (index === 0 || !line.trim()) return;

    const parts = splitCsvLine(line);
    if (parts.length < 3) return;

    const modeStr = parts[0].trim();
    const seq = parts[1];
    if (!seq) return;

    const realSequence = formatSequence(seq);
    const dataObj = {
      h: formatValue(parts[2]),
      dist: {
        '♣': formatValue(parts[3]),
        '♦': formatValue(parts[4]),
        '♥': formatValue(parts[5]),
        '♠': formatValue(parts[6])
      },
      desc: (parts[8] || parts[7] || '').replace(/"/g, '').trim()
    };

    const goesTo2 = modeStr === '2' || modeStr === '' || modeStr.toLowerCase().includes('tous');
    const goesTo4 = modeStr === '4' || modeStr === '' || modeStr.toLowerCase().includes('tous');

    if (goesTo2) base2J[realSequence] = dataObj;
    if (goesTo4) base4J[realSequence] = dataObj;
  });
});

const outputCode = `// Généré le ${new Date().toLocaleString()}\n` +
  `export const sefDatabase2Players = ${JSON.stringify(base2J, null, 2)};\n\n` +
  `export const sefDatabase4Players = ${JSON.stringify(base4J, null, 2)};`;

fs.writeFileSync(OUTPUT_FILE, outputCode, 'utf8');

console.log(`\n✅ Conversion réussie !`);
console.log(`   Fichier : ${OUTPUT_FILE}`);