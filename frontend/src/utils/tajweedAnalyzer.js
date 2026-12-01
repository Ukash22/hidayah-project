/**
 * Comprehensive Tajweed, Makharijul Huruf (Articulation Points) & Pronunciation Analyzer
 * Covers:
 * - Nasalization (Ghunnah), Noon Mushaddadah (نّ), Meem Mushaddadah (مّ)
 * - Noon Sakinah & Tanween: Izhar, Idgham (with/without Ghunnah), Iqlab, Ikhfa
 * - Madd (Elongation) & Types: Tabi'i (2), Wajib Muttasil (4-5), Ja'iz Munfasil (4-5), Lazim (6)
 * - Qalqalah (Echoing)
 * - Makharijul Huruf (Al-Jawf, Al-Halq, Al-Lisan, Ash-Shafatan, Al-Khayshum)
 */

export const TAJWEED_RULE_CATALOG = {
    ghunnah: {
        id: 'ghunnah',
        name: 'Ghunnah (Nasalization)',
        arabic: 'غُنَّة (نّ / مّ)',
        harakat: '2 Harakat',
        makhraj: 'Al-Khayshum (Nasal Passage)',
        color: '#16a34a',
        tip: 'Hold the nasal sound cleanly from the nasal passage for 2 counts.'
    },
    noon_mushaddadah: {
        id: 'noon_mushaddadah',
        name: 'Noon Mushaddadah (نّ)',
        arabic: 'نُون مُشَدَّدَة',
        harakat: '2 Harakat (Mandatory)',
        makhraj: 'Al-Khayshum (Nasal Passage)',
        color: '#16a34a',
        tip: 'Noon with Shaddah requires a full 2-harakat nasal Ghunnah.'
    },
    meem_mushaddadah: {
        id: 'meem_mushaddadah',
        name: 'Meem Mushaddadah (مّ)',
        arabic: 'مِيم مُشَدَّدَة',
        harakat: '2 Harakat (Mandatory)',
        makhraj: 'Ash-Shafatan + Al-Khayshum',
        color: '#16a34a',
        tip: 'Close both lips gently and hold the nasal Ghunnah for 2 counts.'
    },
    izhar: {
        id: 'izhar',
        name: 'Izhar Halqi (Clear Pronunciation)',
        arabic: 'إِظْهَار حَلْقِي',
        harakat: 'No Ghunnah Hold',
        makhraj: 'Al-Halq (Throat Letters: ء ه ع ح غ خ)',
        color: '#0f766e',
        tip: 'Pronounce Noon Sakinah or Tanween clearly without nasal elongation before throat letters.'
    },
    idgham_ghunnah: {
        id: 'idgham_ghunnah',
        name: 'Idgham with Ghunnah (Merging)',
        arabic: 'إِدْغَام بِغُنَّة (ي ن م و)',
        harakat: '2 Harakat',
        makhraj: 'Al-Khayshum (Nasal Passage)',
        color: '#16a34a',
        tip: 'Merge Noon Sakinah/Tanween smoothly into (ي ن م و) with 2-count nasalization.'
    },
    idgham_wo_ghunnah: {
        id: 'idgham_wo_ghunnah',
        name: 'Idgham without Ghunnah',
        arabic: 'إِدْغَام بِغَيْرِ غُنَّة (ل ر)',
        harakat: 'Complete Merge',
        makhraj: 'Al-Lisan (Tip of Tongue)',
        color: '#64748b',
        tip: 'Merge completely into Lam (ل) or Ra (ر) with zero nasal sound.'
    },
    iqlab: {
        id: 'iqlab',
        name: 'Iqlab (Conversion to Meem)',
        arabic: 'إِقْلَاب (ب)',
        harakat: '2 Harakat',
        makhraj: 'Ash-Shafatan + Al-Khayshum',
        color: '#16a34a',
        tip: 'Convert Noon Sakinah/Tanween into a light Meem with 2-count Ghunnah before Ba (ب).'
    },
    ikhafa: {
        id: 'ikhafa',
        name: 'Ikhfa (Concealment)',
        arabic: 'إِخْفَاء',
        harakat: '2 Harakat',
        makhraj: 'Al-Khayshum (Nasal Passage)',
        color: '#16a34a',
        tip: 'Hide the Noon sound between Izhar and Idgham while holding Ghunnah for 2 counts.'
    },
    madda_normal: {
        id: 'madda_normal',
        name: "Madd Tabi'i (Natural Elongation)",
        arabic: 'مَدّ طَبِيعِي',
        harakat: '2 Harakat',
        makhraj: 'Al-Jawf (Oral/Throat Cavity)',
        color: '#dc2626',
        tip: 'Stretch smoothly for exactly 2 counts without shortening or over-stretching.'
    },
    madda_obligatory: {
        id: 'madda_obligatory',
        name: 'Madd Wajib Muttasil (Obligatory)',
        arabic: 'مَدّ وَاجِب مُتَّصِل',
        harakat: '4–5 Harakat',
        makhraj: 'Al-Jawf (Oral/Throat Cavity)',
        color: '#dc2626',
        tip: 'Hamzah follows Madd inside the same word — stretch 4 to 5 counts.'
    },
    madda_permissible: {
        id: 'madda_permissible',
        name: "Madd Ja'iz Munfasil (Permissible)",
        arabic: 'مَدّ جَائِز مُنْفَصِل',
        harakat: '4–5 Harakat',
        makhraj: 'Al-Jawf (Oral/Throat Cavity)',
        color: '#dc2626',
        tip: 'Madd at word end followed by Hamzah in next word — stretch 4 to 5 counts (or 2 in Qasr).'
    },
    madda_necessary: {
        id: 'madda_necessary',
        name: 'Madd Lazim (Necessary)',
        arabic: 'مَدّ لَازِم',
        harakat: '6 Harakat',
        makhraj: 'Al-Jawf (Oral/Throat Cavity)',
        color: '#b91c1c',
        tip: 'Sukun or Shaddah follows Madd — hold full 6 counts consistently.'
    },
    qalaqah: {
        id: 'qalaqah',
        name: 'Qalqalah (Echoing Bounce)',
        arabic: 'قَلْقَلَة (ق ط ب ج د)',
        harakat: 'Crisp Bounce',
        makhraj: 'Al-Lisan / Ash-Shafatan',
        color: '#0284c7',
        tip: 'Release the sakin letter (ق ط ب ج د) with a clear echoing bounce without adding a vowel.'
    },
    ham_wasl: {
        id: 'ham_wasl',
        name: 'Hamzatul Wasl (Connecting Alef)',
        arabic: 'هَمْزَةُ الْوَصْل (ٱ)',
        harakat: 'Drop in Connection',
        makhraj: 'Al-Halq (Only on Start)',
        color: '#94a3b8',
        tip: 'Drop the Alif sound when connecting from the previous word; pronounce it only when starting on this word.'
    }
};

// Makharijul Huruf (Articulation Points) for all 28 Arabic letters
export const MAKHRAJ_MAP = {
    'ا': { group: 'Al-Jawf (Oral Cavity)', detail: 'Empty space of throat and mouth (Madd)' },
    'و': { group: 'Ash-Shafatan / Al-Jawf', detail: 'Rounding both lips' },
    'ي': { group: 'Al-Lisan / Al-Jawf', detail: 'Middle of tongue raised toward hard palate' },
    'ء': { group: 'Al-Halq (Deep Throat)', detail: 'Bottom of throat (Aqsa al-Halq)' },
    'ه': { group: 'Al-Halq (Deep Throat)', detail: 'Bottom of throat with soft breath' },
    'ع': { group: 'Al-Halq (Middle Throat)', detail: 'Middle of throat (Wasat al-Halq)' },
    'ح': { group: 'Al-Halq (Middle Throat)', detail: 'Middle of throat, crisp breathy friction' },
    'غ': { group: 'Al-Halq (Upper Throat)', detail: 'Top of throat near uvula (Adna al-Halq)' },
    'خ': { group: 'Al-Halq (Upper Throat)', detail: 'Top of throat, heavy friction' },
    'ق': { group: 'Al-Lisan (Deepest Tongue)', detail: 'Back of tongue touching soft palate (Heavy)' },
    'ك': { group: 'Al-Lisan (Deep Tongue)', detail: 'Back of tongue forward of Qaf, hard/soft palate' },
    'ج': { group: 'Al-Lisan (Middle Tongue)', detail: 'Middle of tongue pressing hard palate' },
    'ش': { group: 'Al-Lisan (Middle Tongue)', detail: 'Middle of tongue with spread air (Tafashshi)' },
    'ض': { group: 'Al-Lisan (Side of Tongue)', detail: 'Lateral edge of tongue against upper molars' },
    'ل': { group: 'Al-Lisan (Front Edge)', detail: 'Front edge of tongue against upper gums' },
    'ن': { group: 'Al-Lisan + Al-Khayshum', detail: 'Tip of tongue on upper gums + nasal cavity' },
    'ر': { group: 'Al-Lisan (Tip of Tongue)', detail: 'Tip of tongue tapping upper gum ridge' },
    'ط': { group: 'Al-Lisan (Tip + Upper Gum)', detail: 'Tip of tongue at base of upper incisors (Heavy)' },
    'د': { group: 'Al-Lisan (Tip + Upper Gum)', detail: 'Tip of tongue at base of upper incisors (Light)' },
    'ت': { group: 'Al-Lisan (Tip + Upper Gum)', detail: 'Tip of tongue at base of upper incisors (Light)' },
    'ص': { group: 'Al-Lisan (Sibilant - Heavy)', detail: 'Tip of tongue near lower incisors, elevated back' },
    'ز': { group: 'Al-Lisan (Sibilant - Light)', detail: 'Tip of tongue near lower incisors, voiced' },
    'س': { group: 'Al-Lisan (Sibilant - Light)', detail: 'Tip of tongue near lower incisors, light hiss' },
    'ظ': { group: 'Al-Lisan (Interdental - Heavy)', detail: 'Tip of tongue against edge of upper incisors (Heavy)' },
    'ذ': { group: 'Al-Lisan (Interdental - Light)', detail: 'Tip of tongue against edge of upper incisors (Light)' },
    'ث': { group: 'Al-Lisan (Interdental - Light)', detail: 'Tip of tongue against edge of upper incisors (Soft)' },
    'ف': { group: 'Ash-Shafatan (Lip)', detail: 'Inside of lower lip touching upper incisors' },
    'ب': { group: 'Ash-Shafatan (Both Lips)', detail: 'Firm closure of both lips' },
    'م': { group: 'Ash-Shafatan + Al-Khayshum', detail: 'Closing both lips + nasal passage' }
};

// Common Makharij / Tafkheem vs Tarqeeq confusion pairs
const CONFUSABLE_MAKHRAJ_PAIRS = [
    ['ق', 'ك', 'Deep Tongue (ق - Heavy) vs Back Tongue (ك - Light)'],
    ['ص', 'س', 'Heavy Sibilant (ص - Tafkheem) vs Light (س - Tarqeeq)'],
    ['ط', 'ت', 'Heavy Stop (ط) vs Light Stop (ت)'],
    ['ض', 'د', 'Side Tongue/Molars (ض) vs Tip of Tongue (د)'],
    ['ظ', 'ذ', 'Heavy Interdental (ظ) vs Light Interdental (ذ)'],
    ['ظ', 'ز', 'Interdental (ظ) vs Sibilant (ز)'],
    ['ذ', 'ز', 'Interdental (ذ - tongue tip out) vs Sibilant (ز)'],
    ['ث', 'س', 'Interdental (ث - tongue tip out) vs Sibilant (س)'],
    ['ح', 'ه', 'Middle Throat (ح - Wasat al-Halq) vs Deep Throat (ه)'],
    ['ع', 'ا', 'Middle Throat (ع - Wasat al-Halq) vs Al-Jawf/Hamzah'],
    ['غ', 'خ', 'Upper Throat Voiced (غ) vs Voiceless (خ)']
];

const THROAT_LETTERS = new Set(['ء', 'أ', 'إ', 'آ', 'ه', 'ع', 'ح', 'غ', 'خ']);

/**
 * Extracts all Tajweed rules present in a single word (from tajweed HTML + Uthmani script).
 */
export const extractWordTajweedRules = (wordHtml, wordPlain, nextWordPlain = '') => {
    const found = new Set();

    // 1. Parse <tajweed class=...> tags from Quran.com text_uthmani_tajweed
    if (wordHtml) {
        const regex = /<tajweed\s+class=([a-zA-Z0-9_]+)/g;
        let match;
        while ((match = regex.exec(wordHtml)) !== null) {
            const cls = match[1];
            if (cls === 'ikhafa' || cls === 'ikhafa_shafawi') found.add('ikhafa');
            else if (TAJWEED_RULE_CATALOG[cls]) found.add(cls);
        }
    }

    // 2. Detect Noon Mushaddadah (نّ) and Meem Mushaddadah (مّ)
    if (wordPlain) {
        if (/ن[\u064E\u064F\u0650\u064B-\u064D]*\u0651|\u0646\u0651/.test(wordPlain)) {
            found.add('noon_mushaddadah');
        }
        if (/م[\u064E\u064F\u0650\u064B-\u064D]*\u0651|\u0645\u0651/.test(wordPlain)) {
            found.add('meem_mushaddadah');
        }

        // 3. Detect Izhar Halqi (Noon Sakinah / Tanween before Throat Letter)
        const hasNoonSakinEnd = /ن\u0652?$|[\u064B\u064C\u064D]$/.test(wordPlain.replace(/[\u06D6-\u06ED]/g, ''));
        if (hasNoonSakinEnd && nextWordPlain) {
            const firstCharNext = nextWordPlain.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g, '')[0];
            if (THROAT_LETTERS.has(firstCharNext)) {
                found.add('izhar');
            }
        }
    }

    return Array.from(found).map(id => TAJWEED_RULE_CATALOG[id]).filter(Boolean);
};

/**
 * Extracts summary of all Tajweed rules across an entire verse.
 */
export const extractVerseTajweedSummary = (verseWordObjs) => {
    const ruleMap = new Map();
    verseWordObjs.forEach((wObj, idx) => {
        const nextPlain = verseWordObjs[idx + 1]?.plain || '';
        const rules = extractWordTajweedRules(wObj.html, wObj.plain, nextPlain);
        rules.forEach(r => {
            if (!ruleMap.has(r.id)) {
                ruleMap.set(r.id, { ...r, count: 1, sampleWord: wObj.plain });
            } else {
                ruleMap.get(r.id).count += 1;
            }
        });
    });
    return Array.from(ruleMap.values());
};

/**
 * Diagnoses specific Makharijul Huruf (articulation) and Tajweed errors between
 * an expected Quran word (normalized) and the closest spoken word (normalized).
 */
export const diagnoseMakhrajAndTajweed = (expectedClean, spokenClean, wordTajweedRules = []) => {
    const makhrajHints = [];

    if (expectedClean && spokenClean && expectedClean !== spokenClean) {
        for (const [a, b, desc] of CONFUSABLE_MAKHRAJ_PAIRS) {
            if ((expectedClean.includes(a) && spokenClean.includes(b)) ||
                (expectedClean.includes(b) && spokenClean.includes(a))) {
                makhrajHints.push(desc);
            }
        }

        // If no confusable pair matched, pinpoint first differing letter's Makhraj
        if (makhrajHints.length === 0) {
            for (let i = 0; i < expectedClean.length; i++) {
                const ch = expectedClean[i];
                if (spokenClean[i] !== ch && MAKHRAJ_MAP[ch]) {
                    makhrajHints.push(`Letter (${ch}): ${MAKHRAJ_MAP[ch].group} — ${MAKHRAJ_MAP[ch].detail}`);
                    break;
                }
            }
        }
    }

    const tajweedTip = wordTajweedRules.length > 0
        ? `${wordTajweedRules[0].name} (${wordTajweedRules[0].harakat}): ${wordTajweedRules[0].tip}`
        : null;

    return {
        makhrajHints,
        tajweedTip
    };
};

const HARAKA_NAMES = {
    '\u064E': 'Fatha (ـَ)',
    '\u064F': 'Damma (ـُ)',
    '\u0650': 'Kasra (ـِ)',
    '\u0652': 'Sukun (ـْ)',
    '\u0651': 'Shaddah (ـّ)',
    '\u064B': 'Tanween Fath (ـً)',
    '\u064C': 'Tanween Damm (ـٌ)',
    '\u064D': 'Tanween Kasr (ـٍ)'
};

const extractHarakatSequence = (word) => {
    if (!word) return [];
    const seq = [];
    for (const ch of word) {
        if (HARAKA_NAMES[ch]) seq.push(ch);
    }
    return seq;
};

/**
 * Checks Harakaat (Fatha/Kasra/Damma/Sukun/Shaddah/Tanween) & Hamzatul Wasl
 * whenever the speech recognizer/AI returns vowelized Arabic.
 */
export const compareHarakaat = (expectedPlain, spokenRaw) => {
    if (!expectedPlain || !spokenRaw) return null;
    const spokenSeq = extractHarakatSequence(spokenRaw);
    if (spokenSeq.length === 0) return null; // Unvowelized transcript — skip harakaat penalty

    const expectedSeq = extractHarakatSequence(expectedPlain);
    if (expectedSeq.length === 0) return null;

    const minLen = Math.min(expectedSeq.length, spokenSeq.length);
    for (let i = 0; i < minLen; i++) {
        if (expectedSeq[i] !== spokenSeq[i]) {
            return `Harakaat mismatch: expected ${HARAKA_NAMES[expectedSeq[i]]}, heard ${HARAKA_NAMES[spokenSeq[i]]}`;
        }
    }
    if (expectedSeq.includes('\u0651') && !spokenSeq.includes('\u0651')) {
        return 'Harakaat mismatch: missing Shaddah (ـّ) emphasis';
    }
    return null;
};
