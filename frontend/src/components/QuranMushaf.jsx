import React, { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import api from '../services/api';
import {
    extractWordTajweedRules,
    extractVerseTajweedSummary,
    diagnoseMakhrajAndTajweed,
    compareHarakaat
} from '../utils/tajweedAnalyzer';

// Quick Passages preset definitions
const QUICK_PASSAGES = [
    { label: 'سورة الفاتحة', surah: 1, from: 1, to: 7, page: 1, range: '1:1-7' },
    { label: 'آية الكرسي', surah: 2, from: 255, to: 255, page: 42, range: '2:255' },
    { label: 'خواتيم البقرة', surah: 2, from: 285, to: 286, page: 49, range: '2:285-286' },
    { label: 'سورة الكهف', surah: 18, from: 1, to: 10, page: 293, range: '18:1-10' },
    { label: 'سورة الملك', surah: 67, from: 1, to: 5, page: 562, range: '67:1-5' },
    { label: 'سورة النبأ', surah: 78, from: 1, to: 10, page: 582, range: '78:1-10' },
    { label: 'سورة الإخلاص', surah: 112, from: 1, to: 4, page: 604, range: '112:1-4' }
];

const RECITERS = [
    { id: 9, name: 'Sheikh Mohamed Siddiq Al-Minshawi' },
    { id: 12, name: 'Sheikh Mahmoud Khalil Al-Husary ★' },
    { id: 7, name: 'Mishary Rashid Alafasy' },
    { id: 1, name: 'AbdulBaset AbdulSamad' },
    { id: 3, name: 'Abdur-Rahman as-Sudais' },
    { id: 10, name: 'Sa`ud ash-Shuraym' },
    { id: 11, name: 'Muhammad Ayyub' }
];

const TRANSLATIONS = [
    { id: 20, name: 'English (Sahih Int.)' },
    { id: 32, name: 'Hausa (Abubakar Gumi)' },
    { id: 125, name: 'Yoruba (Shaykh Abu Rahimah)' },
    { id: 31, name: 'French (Hamidullah)' },
    { id: 83, name: 'Spanish (Isa Garcia)' },
    { id: 33, name: 'Indonesian (Bahasa)' },
    { id: 97, name: 'Urdu (Jalandhry)' }
];

// Comprehensive Arabic text normalizer (handling Uthmani Alef Wasla, Hamzas, Maddas, Diacritics)
const normalizeArabic = (text) => {
    if (!text) return '';
    return text
        // 1. Remove all Quranic marks, diacritics, vowels, tatweel
        .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
        // 2. Normalize all Alef variants (Wasla \u0671, Hamza \u0622\u0623\u0625, Madda) to plain Alef \u0627
        .replace(/[\u0671\u0622\u0623\u0625\u0672\u0673\u0675]/g, '\u0627')
        // 3. Normalize Yeh variants
        .replace(/[\u0649\u06CC]/g, '\u064A')
        // 4. Normalize Teh Marbuta to Heh
        .replace(/\u0629/g, '\u0647')
        // 5. Normalize Waw with Hamza
        .replace(/\u0624/g, '\u0648')
        // 6. Normalize Yeh with Hamza
        .replace(/\u0626/g, '\u064A')
        // 7. Strip isolated hamza
        .replace(/\u0621/g, '')
        // 8. Retain only Arabic letters and whitespace
        .replace(/[^\u0600-\u06FF\s]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
};

// Word-level phonetic similarity comparison (Levenshtein + Substring)
const getWordSimilarity = (s1, s2) => {
    if (!s1 || !s2) return 0;
    if (s1 === s2) return 1.0;
    if (s1.includes(s2) || s2.includes(s1)) return 0.9;
    
    const track = Array(s2.length + 1).fill(null).map(() => Array(s1.length + 1).fill(null));
    for (let i = 0; i <= s1.length; i += 1) track[0][i] = i;
    for (let j = 0; j <= s2.length; j += 1) track[j][0] = j;
    for (let j = 1; j <= s2.length; j += 1) {
        for (let i = 1; i <= s1.length; i += 1) {
            const indicator = s1[i - 1] === s2[j - 1] ? 0 : 1;
            track[j][i] = Math.min(
                track[j][i - 1] + 1,
                track[j - 1][i] + 1,
                track[j - 1][i - 1] + indicator
            );
        }
    }
    const dist = track[s2.length][s1.length];
    return Math.max(0, 1 - (dist / Math.max(s1.length, s2.length)));
};

// Word overlap score to select best matching verse among search results
const scoreSearchMatch = (query, verseText) => {
    const qWords = normalizeArabic(query).split(' ').filter(Boolean);
    const vWords = normalizeArabic(verseText).split(' ').filter(Boolean);
    let matched = 0;
    for (const qw of qWords) {
        if (vWords.some(vw => vw.includes(qw) || qw.includes(vw))) {
            matched += 1;
        }
    }
    return matched / Math.max(qWords.length, 1);
};

// Clean recitation query by removing conversational prefixes, Isti'adhah and Basmalah
const cleanRecitationQuery = (raw) => {
    let clean = normalizeArabic(raw);
    clean = clean.replace(/^(اعوذ بالله من الشيطان الرجيم|اعوذ بالله)\s*/, '');
    const withoutBasmalah = clean.replace(/^بسم الله الرحمن الرحيم\s*/, '').trim();
    if (withoutBasmalah.length > 2) {
        return withoutBasmalah;
    }
    return clean;
};

// HTML-aware splitter for text_uthmani_tajweed so word indices match evaluation 1:1
const splitTajweedIntoWords = (tajweedHtml) => {
    if (!tajweedHtml) return [];
    const cleaned = tajweedHtml.replace(/<span class=end>.*?<\/span>/g, '').trim();
    const words = [];
    let current = '';
    const stack = [];
    let i = 0;
    while (i < cleaned.length) {
        if (cleaned[i] === '<') {
            const closeIdx = cleaned.indexOf('>', i);
            if (closeIdx !== -1) {
                const tag = cleaned.slice(i, closeIdx + 1);
                if (tag.startsWith('</')) {
                    stack.pop();
                } else if (!tag.endsWith('/>')) {
                    stack.push(tag);
                }
                current += tag;
                i = closeIdx + 1;
                continue;
            }
        }
        if (cleaned[i] === ' ') {
            if (current.replace(/<[^>]+>/g, '').trim().length > 0) {
                for (let s = stack.length - 1; s >= 0; s--) {
                    current += '</tajweed>';
                }
                words.push(current);
                current = stack.join('');
            }
            i++;
            continue;
        }
        current += cleaned[i];
        i++;
    }
    if (current.replace(/<[^>]+>/g, '').trim().length > 0) {
        for (let s = stack.length - 1; s >= 0; s--) {
            current += '</tajweed>';
        }
        words.push(current);
    }
    return words;
};

// Unified word list extractor returning { html, plain }[] for consistent indexing
const getVerseWords = (verseObj) => {
    if (!verseObj) return [];
    if (verseObj.text_uthmani_tajweed) {
        const tWords = splitTajweedIntoWords(verseObj.text_uthmani_tajweed);
        if (tWords.length > 0) {
            return tWords.map(html => ({
                html,
                plain: html.replace(/<[^>]+>/g, '')
            }));
        }
    }
    return (verseObj.text_uthmani || '')
        .split(' ')
        .filter(w => Boolean(w) && !/^[\u06D6-\u06ED]+$/.test(w))
        .map(w => ({ html: w, plain: w }));
};

const QuranMushaf = ({ onClose, onSyncState, syncedState, isTutor = false }) => {
    // ── Navigation & Selection State ──
    const [surahs, setSurahs] = useState([]);
    const [selectedSurah, setSelectedSurah] = useState(1);
    const [currentPage, setCurrentPage] = useState(1);
    const [ayahFrom, setAyahFrom] = useState(1);
    const [ayahTo, setAyahTo] = useState(7);
    const [verses, setVerses] = useState([]);
    const [loading, setLoading] = useState(false);

    // ── Reading Modes, Tajweed & Timing ──
    const [readingMode, setReadingMode] = useState('visible'); // 'visible' | 'blurred'
    const [unblurredVerses, setUnblurredVerses] = useState({});
    const [filterTiming, setFilterTiming] = useState('after'); // 'after' | 'live'
    const [autoDetect, setAutoDetect] = useState(true);
    const [tajweedEnabled, setTajweedEnabled] = useState(true);
    const [showColorGuide, setShowColorGuide] = useState(false);
    const [zoomLevel, setZoomLevel] = useState(100);

    // ── Reciter & Playback ──
    const [selectedReciter, setSelectedReciter] = useState(9); // Al-Minshawi
    const [playbackSpeed, setPlaybackSpeed] = useState(1.0);
    const [activeVerseKey, setActiveVerseKey] = useState(null);
    const [activeVerseKeys, setActiveVerseKeys] = useState([]);
    const [isPlaying, setIsPlaying] = useState(false);
    const audioRef = useRef(new Audio());

    // ── Translation State ──
    const [showTranslation, setShowTranslation] = useState(false);
    const [selectedTranslationId, setSelectedTranslationId] = useState(20);

    // ── Recording, Auto-Detect & Evaluation State ──
    const [isRecording, setIsRecording] = useState(false);
    const isRecordingRef = useRef(false);
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [recordingTime, setRecordingTime] = useState(0);
    const [recordedAudioUrl, setRecordedAudioUrl] = useState(null);
    const [lastCheckedText, setLastCheckedText] = useState('Ready to recite any Surah & Ayah');
    const [spokenArabicTranscript, setSpokenArabicTranscript] = useState('');
    const spokenArabicTranscriptRef = useRef('');
    const accumulatedFinalRef = useRef('');
    const preferAudioRecorderRef = useRef(false);
    const [speechDiagnostic, setSpeechDiagnostic] = useState('');
    const filterTimingRef = useRef(filterTiming);
    const isDetectingRef = useRef(false);
    const speechSupported = typeof window !== 'undefined' && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

    // Evaluation results
    const [evaluationResult, setEvaluationResult] = useState(null);

    // Word status map: { [verseKey_wordIdx]: 'correct' | 'mistake' | 'skipped' | 'repeated' }
    const [wordStatusMap, setWordStatusMap] = useState({});

    // Identified mistakes for explicit "show the place of mistake" listing
    const [detectedMistakesList, setDetectedMistakesList] = useState([]);

    // Spoken transcript captured for display & audit
    const [lastSpokenTranscript, setLastSpokenTranscript] = useState('');

    // Recent Recitation Sessions history
    const [recentSessions, setRecentSessions] = useState([
        { id: 1, surahId: 112, surahName: 'Al-Ikhlas', ayatRange: '1-1', page: 604, accuracy: 100, words: '4/4', date: 'Just now' },
        { id: 2, surahId: 2, surahName: 'Al-Baqarah', ayatRange: '6-6', page: 3, accuracy: 82, words: '9/11', date: '15 mins ago' },
        { id: 3, surahId: 67, surahName: 'Al-Mulk', ayatRange: '1-1', page: 562, accuracy: 90, words: '9/10', date: '1 hr ago' },
        { id: 4, surahId: 1, surahName: 'Al-Fatihah', ayatRange: '2-3', page: 1, accuracy: 100, words: '5/5', date: 'Yesterday' }
    ]);

    // ── Recurring Stumbles List ──
    const [recurringStumbles] = useState([
        { word: 'اهْدِنَا', count: 1, verseKey: '1:6' },
        { word: 'الرَّحِيمِ', count: 1, verseKey: '1:3' },
        { word: 'الرَّحْمَٰنِ', count: 1, verseKey: '1:3' },
        { word: 'مَالِكِ', count: 1, verseKey: '1:4' },
        { word: 'يَوْمِ', count: 1, verseKey: '1:4' },
        { word: 'إِيَّاكَ', count: 1, verseKey: '1:5' },
        { word: 'نَعْبُدُ', count: 1, verseKey: '1:5' },
        { word: 'نَسْتَعِينُ', count: 2, verseKey: '1:5' }
    ]);

    const mediaRecorderRef = useRef(null);
    const audioChunksRef = useRef([]);
    const timerIntervalRef = useRef(null);
    const recordedAudioElementRef = useRef(null);
    const speechRecognitionRef = useRef(null);

    useEffect(() => {
        filterTimingRef.current = filterTiming;
    }, [filterTiming]);

    // ── Live Sync from Peer (Tutor <-> Student) ──
    useEffect(() => {
        if (!syncedState) return;
        if (syncedState.page && syncedState.page !== currentPage) {
            setCurrentPage(syncedState.page);
        }
        if (syncedState.surah && syncedState.surah !== selectedSurah) {
            setSelectedSurah(syncedState.surah);
        }
        if (syncedState.activeVerseKey !== undefined) {
            setActiveVerseKey(syncedState.activeVerseKey);
        }
        if (syncedState.activeVerseKeys !== undefined) {
            setActiveVerseKeys(syncedState.activeVerseKeys);
        }
        if (syncedState.showTranslation !== undefined) {
            setShowTranslation(syncedState.showTranslation);
        }
        if (syncedState.evaluationResult !== undefined) {
            setEvaluationResult(syncedState.evaluationResult);
        }
        if (syncedState.wordStatusMap !== undefined) {
            setWordStatusMap(syncedState.wordStatusMap);
        }
        if (syncedState.detectedMistakesList !== undefined) {
            setDetectedMistakesList(syncedState.detectedMistakesList);
        }
    }, [syncedState]);

    const broadcastSync = useCallback((patch) => {
        if (onSyncState) {
            onSyncState({
                page: currentPage,
                surah: selectedSurah,
                activeVerseKey,
                activeVerseKeys,
                showTranslation,
                selectedTranslationId,
                evaluationResult,
                wordStatusMap,
                detectedMistakesList,
                ...patch
            });
        }
    }, [onSyncState, currentPage, selectedSurah, activeVerseKey, activeVerseKeys, showTranslation, selectedTranslationId, evaluationResult, wordStatusMap, detectedMistakesList]);

    // ── Fetch Surahs list on mount ──
    useEffect(() => {
        const fetchSurahs = async () => {
            try {
                const res = await axios.get('https://api.quran.com/api/v4/chapters');
                setSurahs(res.data.chapters || []);
            } catch (err) {
                console.error('Failed to fetch surahs', err);
            }
        };
        fetchSurahs();
    }, []);

    // ── Fetch verses & translations for current page ──
    useEffect(() => {
        let isMounted = true;
        const fetchPageVerses = async () => {
            setLoading(true);
            try {
                const url = `https://api.quran.com/api/v4/verses/by_page/${currentPage}?translations=${selectedTranslationId}&fields=text_uthmani,text_uthmani_tajweed,words`;
                const res = await axios.get(url);
                if (isMounted) {
                    const fetchedVerses = res.data.verses || [];
                    setVerses(fetchedVerses);
                    
                    if (fetchedVerses.length > 0 && !activeVerseKey) {
                        const chapterId = Number(fetchedVerses[0].verse_key.split(':')[0]);
                        if (chapterId !== selectedSurah) {
                            setSelectedSurah(chapterId);
                        }
                    }
                }
            } catch (err) {
                console.error('Failed to fetch page data', err);
            } finally {
                if (isMounted) setLoading(false);
            }
        };
        fetchPageVerses();
        return () => { isMounted = false; };
    }, [currentPage, selectedTranslationId]);

    // ── Audio playback controls (single verse & sequential multi-verse queue) ──
    const playQueueRef = useRef([]);

    const pauseAudio = useCallback(() => {
        playQueueRef.current = [];
        audioRef.current.pause();
        setIsPlaying(false);
    }, []);

    const playVerse = useCallback(async (verseKey, preserveQueue = false) => {
        if (!preserveQueue) {
            playQueueRef.current = [];
        }
        try {
            setActiveVerseKey(verseKey);
            setIsPlaying(true);
            broadcastSync({ activeVerseKey: verseKey });

            const res = await axios.get(`https://api.quran.com/api/v4/recitations/${selectedReciter}/by_ayah/${verseKey}`);
            if (res.data.audio_files && res.data.audio_files.length > 0) {
                let audioUrl = res.data.audio_files[0].url;
                let finalAudioUrl = audioUrl.startsWith('//') ? `https:${audioUrl}` :
                                    !audioUrl.startsWith('http') ? `https://verses.quran.com/${audioUrl}` : audioUrl;

                const audioEl = audioRef.current;
                audioEl.pause();
                audioEl.src = finalAudioUrl;
                audioEl.playbackRate = playbackSpeed;
                audioEl.volume = 1.0;
                audioEl.play().catch(err => {
                    console.warn('Audio play error:', err);
                    setIsPlaying(false);
                });
            } else {
                setIsPlaying(false);
            }
        } catch (err) {
            console.error('Sheikh audio playback failed', err);
            setIsPlaying(false);
        }
    }, [selectedReciter, playbackSpeed, broadcastSync]);

    const playVerseSequence = useCallback((verseKeysList = []) => {
        const cleaned = verseKeysList.filter(Boolean);
        if (cleaned.length === 0) return;
        playQueueRef.current = cleaned.slice(1);
        playVerse(cleaned[0], true);
    }, [playVerse]);

    const playVerseRef = useRef(playVerse);
    useEffect(() => { playVerseRef.current = playVerse; }, [playVerse]);

    useEffect(() => {
        const handleEnded = () => {
            if (playQueueRef.current && playQueueRef.current.length > 0) {
                const nextKey = playQueueRef.current.shift();
                if (nextKey) {
                    playVerseRef.current(nextKey, true);
                    return;
                }
            }
            setIsPlaying(false);
        };
        const el = audioRef.current;
        el.addEventListener('ended', handleEnded);
        return () => el.removeEventListener('ended', handleEnded);
    }, []);

    // ── Quick Passage Selection ──
    const handleSelectQuickPassage = (qp) => {
        setSelectedSurah(qp.surah);
        setAyahFrom(qp.from);
        setAyahTo(qp.to);
        setCurrentPage(qp.page);
        const vk = `${qp.surah}:${qp.from}`;
        setActiveVerseKey(vk);
        const sObj = surahs.find(item => item.id === qp.surah);
        setLastCheckedText(`${sObj?.name_simple || qp.label} (Ayat ${qp.range}) - Ready to recite`);
        broadcastSync({ page: qp.page, surah: qp.surah, activeVerseKey: vk });
    };

    // ── Surah selector change ──
    const handleSurahChange = async (e) => {
        const sid = Number(e.target.value);
        setSelectedSurah(sid);
        setAyahFrom(1);
        setAyahTo(1);
        const targetVerseKey = `${sid}:1`;
        setActiveVerseKey(targetVerseKey);
        try {
            const vRes = await axios.get(`https://api.quran.com/api/v4/verses/by_key/${targetVerseKey}?fields=page_number`);
            if (vRes.data?.verse?.page_number) {
                const p = vRes.data.verse.page_number;
                setCurrentPage(p);
                const sObj = surahs.find(item => item.id === sid);
                setLastCheckedText(`${sObj?.name_simple || 'Surah'} (Ayah 1) - Selected to recite`);
                broadcastSync({ page: p, surah: sid, activeVerseKey: targetVerseKey });
                return;
            }
        } catch (_e) {}
        const s = surahs.find(item => item.id === sid);
        if (s && s.pages && s.pages[0]) {
            setCurrentPage(s.pages[0]);
            broadcastSync({ page: s.pages[0], surah: sid, activeVerseKey: targetVerseKey });
        }
    };

    const handleOpenInMushaf = async () => {
        const targetVerseKey = `${selectedSurah}:${ayahFrom}`;
        setActiveVerseKey(targetVerseKey);
        try {
            const vRes = await axios.get(`https://api.quran.com/api/v4/verses/by_key/${targetVerseKey}?fields=page_number`);
            if (vRes.data?.verse?.page_number) {
                const p = vRes.data.verse.page_number;
                setCurrentPage(p);
                const sObj = surahs.find(item => item.id === selectedSurah);
                setLastCheckedText(`${sObj?.name_simple || 'Surah'} (Ayah ${ayahFrom}) - Selected to recite`);
                broadcastSync({ page: p, surah: selectedSurah, activeVerseKey: targetVerseKey });
                return;
            }
        } catch (_e) {}
        const s = surahs.find(item => item.id === selectedSurah);
        if (s && s.pages && s.pages[0]) {
            setCurrentPage(s.pages[0]);
            broadcastSync({ page: s.pages[0], surah: selectedSurah, activeVerseKey: targetVerseKey });
        }
    };

    // ── Global Quran Voice Auto-Detection Across All 114 Surahs ──
    const detectQuranVerseFromSpokenArabic = async (transcriptText) => {
        if (!transcriptText || transcriptText.trim().length === 0) return null;
        try {
            const cleanQuery = cleanRecitationQuery(transcriptText);
            if (cleanQuery.length < 3) return null;

            const allWords = cleanQuery.split(' ').filter(Boolean);
            // If multi-verse recording (> 7 words), search with the opening 6 words to lock onto the starting Ayah
            const primaryQuery = allWords.length > 7 ? allWords.slice(0, 6).join(' ') : cleanQuery;

            // Step 1: Global search query across all 6,236 verses
            let searchRes = await axios.get(`https://api.quran.com/api/v4/search?q=${encodeURIComponent(primaryQuery)}&size=8`);
            let results = searchRes.data?.search?.results;

            // Step 2: If no immediate results, query using the first 3-4 words
            if (!results || results.length === 0) {
                if (allWords.length > 2) {
                    const shortQuery = allWords.slice(0, Math.min(allWords.length, 4)).join(' ');
                    searchRes = await axios.get(`https://api.quran.com/api/v4/search?q=${encodeURIComponent(shortQuery)}&size=8`);
                    results = searchRes.data?.search?.results;
                }
            }

            // Step 3: Rank results by word overlap against opening words to pick the EXACT starting ayah
            if (results && results.length > 0) {
                let bestMatch = results[0];
                let highestScore = -1;

                for (const r of results) {
                    const score = scoreSearchMatch(primaryQuery, r.text);
                    if (score > highestScore) {
                        highestScore = score;
                        bestMatch = r;
                    }
                }

                if (highestScore >= 0.35 || results.length === 1) {
                    const verseKey = bestMatch.verse_key; // e.g. "67:1" or "112:1" or "2:6"
                    
                    // Fetch full verse details (chapter, exact page number, uthmani & tajweed text)
                    const verseRes = await axios.get(`https://api.quran.com/api/v4/verses/by_key/${verseKey}?fields=text_uthmani,text_uthmani_tajweed,chapter_id,page_number`);
                    const verseData = verseRes.data.verse;
                    return {
                        verseKey,
                        surahId: Number(verseKey.split(':')[0]),
                        ayahNumber: Number(verseKey.split(':')[1]),
                        pageNumber: verseData.page_number,
                        textUthmani: verseData.text_uthmani,
                        textTajweed: verseData.text_uthmani_tajweed
                    };
                }
            }
        } catch (err) {
            console.warn('Global Quran verse search error:', err);
        }
        return null;
    };

    // ── Multi-Verse Recitation Analysis (Harakaat, Wasl, Tajweed & Makharijul Huruf) ──
    const executeRecitationAnalysis = async (transcriptText = '') => {
        setIsAnalyzing(true);
        setLastSpokenTranscript(transcriptText);
        try {
            let detected = null;
            const trimmedTranscript = (transcriptText || '').trim();
            if (autoDetect && trimmedTranscript.length > 0) {
                detected = await detectQuranVerseFromSpokenArabic(trimmedTranscript);
            }

            if (autoDetect && trimmedTranscript.length === 0) {
                preferAudioRecorderRef.current = true;
                setSpeechDiagnostic('No Arabic speech captured by browser — switched to Audio AI mode. Please tap Start Reciting again.');
                setEvaluationResult({
                    surahTitle: 'No Speech Captured',
                    surahArabic: '',
                    verseKey: activeVerseKey || '',
                    ayatCount: 0,
                    isAutoDetected: false,
                    noSpeechDetected: true,
                    accuracy: 0,
                    correct: 0,
                    wrong: 0,
                    missed: 0,
                    compareAyahNumber: ayahFrom || 1,
                    tajweedRules: []
                });
                setWordStatusMap({});
                setActiveVerseKeys([]);
                setDetectedMistakesList([]);
                return;
            }

            const targetSurahId = detected ? detected.surahId : selectedSurah;
            const startVerseKey = detected ? detected.verseKey : (activeVerseKey || `${selectedSurah}:${ayahFrom}`);
            let targetPage = detected ? detected.pageNumber : currentPage;
            const startAyahNum = detected ? detected.ayahNumber : Number(startVerseKey.split(':')[1] || 1);

            if (!detected && startVerseKey) {
                try {
                    const pageLookup = await axios.get(`https://api.quran.com/api/v4/verses/by_key/${startVerseKey}?fields=page_number`);
                    if (pageLookup.data?.verse?.page_number) {
                        targetPage = pageLookup.data.verse.page_number;
                    }
                } catch (_e) {}
            }

            const surahObj = surahs.find(s => s.id === targetSurahId) || { name_simple: 'Surah', name_arabic: 'سورة' };

            // Prepare spoken words (both raw with harakaat and normalized without harakaat)
            const rawSpokenWords = trimmedTranscript
                .replace(/^(أعوذ بالله من الشيطان الرجيم|اعوذ بالله من الشيطان الرجيم)\s*/, '')
                .split(' ')
                .filter(Boolean);
            const cleanSpoken = cleanRecitationQuery(transcriptText);
            const normalizedSpokenWords = cleanSpoken.split(' ').filter(Boolean);
            const noSpeechDetected = normalizedSpokenWords.length === 0;

            // Fetch consecutive verses in the same Surah so we evaluate ALL verses recited in the recording!
            let candidateVerses = [];
            try {
                const batchPage = Math.max(1, Math.ceil(startAyahNum / 25));
                const chRes = await axios.get(`https://api.quran.com/api/v4/verses/by_chapter/${targetSurahId}?per_page=25&page=${batchPage}&fields=text_uthmani,text_uthmani_tajweed,page_number`);
                const chVerses = chRes.data?.verses || [];
                candidateVerses = chVerses.filter(v => Number(v.verse_key.split(':')[1]) >= startAyahNum).slice(0, 15);
            } catch (_e) {}

            if (candidateVerses.length === 0) {
                let fallbackObj = detected ? {
                    verse_key: startVerseKey,
                    text_uthmani: detected.textUthmani,
                    text_uthmani_tajweed: detected.textTajweed,
                    page_number: targetPage
                } : verses.find(v => v.verse_key === startVerseKey);
                if (!fallbackObj?.text_uthmani) {
                    try {
                        const vRes = await axios.get(`https://api.quran.com/api/v4/verses/by_key/${startVerseKey}?fields=text_uthmani,text_uthmani_tajweed,page_number`);
                        fallbackObj = vRes.data?.verse;
                    } catch (_e) {}
                }
                if (fallbackObj) candidateVerses = [fallbackObj];
            }

            // Evaluate sequentially across all verses present in the recording
            const statusMap = {};
            const mistakesList = [];
            const allMatchedVerseWordObjs = [];
            const matchedVerseKeys = [];
            let totalWords = 0;
            let correctCount = 0;
            let wrongCount = 0;
            let skippedCount = 0;
            let spokenCursor = 0;

            for (let vIdx = 0; vIdx < candidateVerses.length; vIdx++) {
                const vObj = candidateVerses[vIdx];
                const vWordObjs = getVerseWords(vObj);
                if (vWordObjs.length === 0) continue;

                // For subsequent verses (vIdx > 0), only include if spoken words actually continue into this verse!
                if (vIdx > 0) {
                    if (noSpeechDetected || spokenCursor >= normalizedSpokenWords.length) break;
                    const remainingSpoken = normalizedSpokenWords.slice(spokenCursor);
                    let probeHits = 0;
                    vWordObjs.forEach((wObj) => {
                        const cw = normalizeArabic(wObj.plain);
                        if (remainingSpoken.some(sw => getWordSimilarity(cw, sw) >= 0.72)) {
                            probeHits += 1;
                        }
                    });
                    const minHitsNeeded = vWordObjs.length <= 3 ? 1 : 2;
                    if (probeHits < minHitsNeeded) break;
                }

                matchedVerseKeys.push(vObj.verse_key);
                totalWords += vWordObjs.length;
                vWordObjs.forEach(w => allMatchedVerseWordObjs.push(w));

                vWordObjs.forEach((wordObj, idx) => {
                    const rawWord = wordObj.plain;
                    const cleanWord = normalizeArabic(rawWord);
                    const wordKey = `${vObj.verse_key}_${idx}`;
                    const nextPlain = vWordObjs[idx + 1]?.plain || '';
                    const wordTajweedRules = extractWordTajweedRules(wordObj.html, rawWord, nextPlain);

                    if (noSpeechDetected) {
                        statusMap[wordKey] = 'skipped';
                        skippedCount += 1;
                    } else {
                        const windowStart = Math.max(0, spokenCursor - 1);
                        const windowEnd = Math.min(normalizedSpokenWords.length, spokenCursor + 5);
                        let maxSim = 0;
                        let bestSpokenW = '';
                        let bestRawSpokenW = '';
                        let bestSpokenIdx = -1;

                        for (let sIdx = windowStart; sIdx < windowEnd; sIdx++) {
                            const sim = getWordSimilarity(cleanWord, normalizedSpokenWords[sIdx]);
                            if (sim > maxSim) {
                                maxSim = sim;
                                bestSpokenW = normalizedSpokenWords[sIdx];
                                bestRawSpokenW = rawSpokenWords[sIdx] || '';
                                bestSpokenIdx = sIdx;
                            }
                        }

                        if (maxSim < 0.80) {
                            for (let sIdx = 0; sIdx < normalizedSpokenWords.length; sIdx++) {
                                const sim = getWordSimilarity(cleanWord, normalizedSpokenWords[sIdx]);
                                if (sim > maxSim) {
                                    maxSim = sim;
                                    bestSpokenW = normalizedSpokenWords[sIdx];
                                    bestRawSpokenW = rawSpokenWords[sIdx] || '';
                                    bestSpokenIdx = sIdx;
                                }
                            }
                        }

                        // Stricter letter accuracy (0.85 for short words, 0.80 for >= 6 chars) + Harakaat check
                        const correctThreshold = cleanWord.length <= 5 ? 0.85 : 0.80;
                        const harakaatIssue = maxSim >= correctThreshold ? compareHarakaat(rawWord, bestRawSpokenW) : null;

                        if (maxSim >= correctThreshold && !harakaatIssue) {
                            statusMap[wordKey] = 'correct';
                            correctCount += 1;
                            if (bestSpokenIdx >= spokenCursor) spokenCursor = bestSpokenIdx + 1;
                        } else if (maxSim >= 0.35) {
                            statusMap[wordKey] = 'mistake';
                            wrongCount += 1;
                            if (bestSpokenIdx >= spokenCursor) spokenCursor = bestSpokenIdx + 1;
                            const diagnosis = diagnoseMakhrajAndTajweed(cleanWord, bestSpokenW, wordTajweedRules);
                            const makhrajList = harakaatIssue
                                ? [harakaatIssue, ...diagnosis.makhrajHints]
                                : diagnosis.makhrajHints;
                            mistakesList.push({
                                word: rawWord,
                                cleanWord,
                                spokenWord: bestSpokenW,
                                wordIndex: idx + 1,
                                verseKey: vObj.verse_key,
                                surahTitle: surahObj.name_simple,
                                makhrajHints: makhrajList,
                                tajweedTip: diagnosis.tajweedTip
                            });
                        } else {
                            statusMap[wordKey] = 'skipped';
                            skippedCount += 1;
                            const diagnosis = diagnoseMakhrajAndTajweed(cleanWord, '', wordTajweedRules);
                            mistakesList.push({
                                word: rawWord,
                                cleanWord,
                                wordIndex: idx + 1,
                                verseKey: vObj.verse_key,
                                surahTitle: surahObj.name_simple,
                                isSkipped: true,
                                makhrajHints: diagnosis.makhrajHints,
                                tajweedTip: diagnosis.tajweedTip
                            });
                        }
                    }
                });
            }

            const endAyahNum = matchedVerseKeys.length > 0
                ? Number(matchedVerseKeys[matchedVerseKeys.length - 1].split(':')[1])
                : startAyahNum;
            const ayatRangeStr = startAyahNum === endAyahNum ? `${startAyahNum}` : `${startAyahNum}-${endAyahNum}`;
            const labelText = `${surahObj.name_simple} (Ayat ${ayatRangeStr}) ${detected ? '✨ Auto-Detected' : '🎯 Selected Verse'}`;
            setLastCheckedText(labelText);

            if (targetPage && targetPage !== currentPage) {
                setCurrentPage(targetPage);
            }
            if (targetSurahId && targetSurahId !== selectedSurah) {
                setSelectedSurah(targetSurahId);
            }
            setAyahFrom(startAyahNum);
            setAyahTo(endAyahNum);
            setActiveVerseKey(startVerseKey);
            setActiveVerseKeys(matchedVerseKeys.length > 0 ? matchedVerseKeys : [startVerseKey]);

            const verseTajweedRules = extractVerseTajweedSummary(allMatchedVerseWordObjs);
            const accuracy = noSpeechDetected || totalWords === 0
                ? 0
                : Math.min(100, Math.max(0, Math.round((correctCount / totalWords) * 100)));

            const newEval = {
                surahTitle: surahObj.name_simple,
                surahArabic: surahObj.name_arabic,
                verseKey: `${targetSurahId}:${ayatRangeStr}`,
                ayatCount: Math.max(1, matchedVerseKeys.length),
                isAutoDetected: Boolean(detected),
                noSpeechDetected,
                accuracy: accuracy,
                correct: correctCount,
                wrong: wrongCount,
                missed: skippedCount,
                compareAyahNumber: startAyahNum,
                tajweedRules: verseTajweedRules
            };

            setWordStatusMap(statusMap);
            setDetectedMistakesList(mistakesList);
            setEvaluationResult(newEval);

            const newSession = {
                id: Date.now(),
                surahId: targetSurahId,
                surahName: surahObj.name_simple,
                ayatRange: startAyahNum === endAyahNum ? `${startAyahNum}-${startAyahNum}` : ayatRangeStr,
                page: targetPage,
                accuracy: accuracy,
                words: `${correctCount}/${Math.max(1, totalWords)}`,
                date: 'Just now'
            };
            setRecentSessions(prev => [newSession, ...prev.slice(0, 9)]);

            broadcastSync({
                page: targetPage,
                surah: targetSurahId,
                activeVerseKey: startVerseKey,
                activeVerseKeys: matchedVerseKeys.length > 0 ? matchedVerseKeys : [startVerseKey],
                evaluationResult: newEval,
                wordStatusMap: statusMap,
                detectedMistakesList: mistakesList
            });
        } finally {
            setIsAnalyzing(false);
        }
    };

    // ── Live Real-Time Detection & Word Highlighting Debouncer ──
    const triggerLiveDetection = useCallback(async (transcript) => {
        if (isDetectingRef.current || !transcript || transcript.trim().length < 5) return;
        const cleaned = cleanRecitationQuery(transcript);
        // Do not lock onto 1:1 if the reciter has only spoken Isti'adhah or Basmalah so far
        if (/^(اعوذ بالله.*|بسم الله الرحمن الرحيم)$/.test(cleaned)) return;
        isDetectingRef.current = true;
        try {
            const match = await detectQuranVerseFromSpokenArabic(transcript);
            if (match) {
                if (match.pageNumber !== currentPage) setCurrentPage(match.pageNumber);
                if (match.surahId !== selectedSurah) {
                    setSelectedSurah(match.surahId);
                    setAyahFrom(match.ayahNumber);
                    setAyahTo(match.ayahNumber);
                }
                setActiveVerseKey(match.verseKey);

                // Live word-by-word highlight while reciting (Tajweed-aligned indices)
                const verseWordObjs = getVerseWords({
                    text_uthmani: match.textUthmani,
                    text_uthmani_tajweed: match.textTajweed
                });
                const cleanSpoken = cleanRecitationQuery(transcript);
                const spokenWords = cleanSpoken.split(' ').filter(Boolean);

                if (verseWordObjs.length > 0 && spokenWords.length > 0) {
                    const liveStatus = {};
                    verseWordObjs.forEach((wordObj, idx) => {
                        const cleanWord = normalizeArabic(wordObj.plain);
                        const wordKey = `${match.verseKey}_${idx}`;
                        let maxSim = 0;
                        for (const sw of spokenWords) {
                            const sim = getWordSimilarity(cleanWord, sw);
                            if (sim > maxSim) maxSim = sim;
                        }
                        if (maxSim >= 0.70) {
                            liveStatus[wordKey] = 'correct';
                        } else if (maxSim >= 0.35 && idx < spokenWords.length) {
                            liveStatus[wordKey] = 'mistake';
                        }
                    });
                    setWordStatusMap(liveStatus);
                }

                broadcastSync({
                    page: match.pageNumber,
                    surah: match.surahId,
                    activeVerseKey: match.verseKey
                });
            }
        } finally {
            isDetectingRef.current = false;
        }
    }, [currentPage, selectedSurah, broadcastSync]);

    // ── Clear & Recite Again (Full Reset) ──
    const handleClearAndReciteAgain = (shouldStartRecording = false) => {
        pauseAudio();
        setWordStatusMap({});
        setDetectedMistakesList([]);
        setEvaluationResult(null);
        setRecordedAudioUrl(null);
        setLastSpokenTranscript('');
        setSpokenArabicTranscript('');
        spokenArabicTranscriptRef.current = '';
        accumulatedFinalRef.current = '';
        setActiveVerseKey(null);
        setActiveVerseKeys([]);
        setLastCheckedText('Ready to recite any Surah & Ayah');
        broadcastSync({
            activeVerseKey: null,
            activeVerseKeys: [],
            evaluationResult: null,
            wordStatusMap: {},
            detectedMistakesList: []
        });
        if (shouldStartRecording) {
            setTimeout(() => startRecording(), 120);
        }
    };

    // ── Backend Audio Transcription Fallback (for WebViews / unsupported SpeechRecognition) ──
    const transcribeAudioFallback = async (audioBlob) => {
        try {
            const formData = new FormData();
            const ext = (audioBlob.type || '').includes('mp4') ? 'm4a' : 'webm';
            formData.append('audio', audioBlob, `recitation.${ext}`);
            const res = await api.post('/api/ai/quran-transcribe/', formData, {
                headers: { 'Content-Type': undefined },
                timeout: 25000
            });
            return (res.data?.transcript || '').trim();
        } catch (err) {
            const status = err?.response?.status;
            if (status === 503) {
                setSpeechDiagnostic('Phone speech engine returned 0 words and Audio AI key (GROQ_API_KEY / OPENAI_API_KEY / GEMINI_API_KEY) is not set on server.');
            } else {
                setSpeechDiagnostic(`Audio AI fallback error (${status || err?.message || 'network'}).`);
            }
            console.warn('Backend Quran transcription fallback unavailable:', status, err?.message || err);
            return '';
        }
    };

    // ── Start Recording (Mobile-Conflict-Free: avoids dual mic lock on Android/iOS) ──
    const startRecording = async (forceAudioMode = false) => {
        try {
            audioChunksRef.current = [];
            spokenArabicTranscriptRef.current = '';
            accumulatedFinalRef.current = '';
            mediaRecorderRef.current = null;
            setSpokenArabicTranscript('');
            setLastSpokenTranscript('');
            setSpeechDiagnostic('');
            setIsAnalyzing(false);
            setDetectedMistakesList([]);

            const isMobile = typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
            const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
            const useAudioRecorderOnly = Boolean(forceAudioMode === true || preferAudioRecorderRef.current);

            const startMediaRecorderFlow = async () => {
                const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
                let mimeType = '';
                if (typeof MediaRecorder !== 'undefined' && typeof MediaRecorder.isTypeSupported === 'function') {
                    if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) mimeType = 'audio/webm;codecs=opus';
                    else if (MediaRecorder.isTypeSupported('audio/webm')) mimeType = 'audio/webm';
                    else if (MediaRecorder.isTypeSupported('audio/mp4')) mimeType = 'audio/mp4';
                }
                const mediaRecorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
                mediaRecorderRef.current = mediaRecorder;

                mediaRecorder.ondataavailable = (event) => {
                    if (event.data && event.data.size > 0) {
                        audioChunksRef.current.push(event.data);
                    }
                };

                mediaRecorder.onstop = () => {
                    const blobType = mediaRecorder.mimeType || mimeType || 'audio/mp4';
                    const audioBlob = new Blob(audioChunksRef.current, { type: blobType });
                    const audioUrl = URL.createObjectURL(audioBlob);
                    setRecordedAudioUrl(audioUrl);
                    stream.getTracks().forEach(track => track.stop());

                    setTimeout(async () => {
                        let transcriptToAnalyze = spokenArabicTranscriptRef.current.trim();
                        if (transcriptToAnalyze.length < 2 && audioBlob.size > 0) {
                            setIsAnalyzing(true);
                            const serverTranscript = await transcribeAudioFallback(audioBlob);
                            if (serverTranscript) {
                                transcriptToAnalyze = serverTranscript;
                                spokenArabicTranscriptRef.current = serverTranscript;
                                setSpokenArabicTranscript(serverTranscript);
                            }
                        }
                        executeRecitationAnalysis(transcriptToAnalyze);
                    }, 700);
                };

                mediaRecorder.start(250);
            };

            // Helper to initialize Web Speech API (called synchronously inside user gesture)
            const launchSpeechRecognition = (continuousMode, onMobileFallbackNeeded) => {
                if (!SpeechRecognition) return false;
                try {
                    const recognition = new SpeechRecognition();
                    recognition.lang = 'ar-SA';
                    recognition.continuous = continuousMode;
                    recognition.interimResults = true;

                    let latestSessionFinal = '';
                    let fatalMicError = false;
                    let triedGenericArabic = false;

                    recognition.onresult = (event) => {
                        let sessionFinal = '';
                        let sessionInterim = '';
                        for (let i = 0; i < event.results.length; ++i) {
                            const txt = event.results[i][0].transcript;
                            if (event.results[i].isFinal) {
                                sessionFinal += txt + ' ';
                            } else {
                                sessionInterim += txt + ' ';
                            }
                        }
                        latestSessionFinal = sessionFinal;
                        const fullTranscript = (accumulatedFinalRef.current + ' ' + sessionFinal + ' ' + sessionInterim)
                            .replace(/\s+/g, ' ')
                            .trim();
                        spokenArabicTranscriptRef.current = fullTranscript;
                        setSpokenArabicTranscript(fullTranscript);

                        if (filterTimingRef.current === 'live') {
                            triggerLiveDetection(fullTranscript);
                        }
                    };

                    recognition.onerror = (e) => {
                        const errType = e?.error || 'unknown';
                        console.warn('Speech recognition warning:', errType);
                        if (errType === 'language-not-supported' && !triedGenericArabic) {
                            triedGenericArabic = true;
                            recognition.lang = 'ar';
                            return;
                        }
                        if (errType === 'not-allowed' || errType === 'service-not-allowed') {
                            fatalMicError = true;
                            setSpeechDiagnostic(`Microphone permission blocked (${errType}).`);
                            alert('Microphone permission is required for Quran AI voice detection. Please allow microphone access in your browser/app settings.');
                        } else if (errType === 'audio-capture' || errType === 'network' || errType === 'language-not-supported') {
                            fatalMicError = true;
                            setSpeechDiagnostic(`Mobile speech error (${errType}) — using Audio AI fallback.`);
                            if (onMobileFallbackNeeded && isRecordingRef.current) {
                                onMobileFallbackNeeded();
                            }
                        }
                    };

                    recognition.onend = () => {
                        if (latestSessionFinal.trim()) {
                            accumulatedFinalRef.current = (accumulatedFinalRef.current + ' ' + latestSessionFinal).trim();
                            latestSessionFinal = '';
                        }
                        // Restart synchronously inside onend so Android Chrome preserves the active mic session
                        if (isRecordingRef.current && !fatalMicError) {
                            try { recognition.start(); } catch (_e) {}
                        }
                    };

                    recognition.start();
                    speechRecognitionRef.current = recognition;
                    return true;
                } catch (recErr) {
                    console.warn('Could not launch speech recognition:', recErr);
                    return false;
                }
            };

            if (isMobile && SpeechRecognition && !useAudioRecorderOnly) {
                // Start SpeechRecognition synchronously on mobile; if mobile speech engine fails, switch to MediaRecorder + backend AI
                const started = launchSpeechRecognition(false, () => {
                    preferAudioRecorderRef.current = true;
                    if (!mediaRecorderRef.current && isRecordingRef.current) {
                        startMediaRecorderFlow().catch(() => {});
                    }
                });
                if (!started) {
                    await startMediaRecorderFlow();
                }
            } else {
                await startMediaRecorderFlow();
                if (SpeechRecognition && !useAudioRecorderOnly) {
                    launchSpeechRecognition(true);
                }
            }

            setIsRecording(true);
            isRecordingRef.current = true;
            setRecordingTime(0);

            timerIntervalRef.current = setInterval(() => {
                setRecordingTime(prev => prev + 1);
            }, 1000);
        } catch (err) {
            console.error('Failed to open microphone:', err);
            alert('Could not access microphone. Please ensure microphone permissions are granted in your browser or app settings.');
        }
    };

    const stopRecording = () => {
        if (!isRecording) return;
        setIsRecording(false);
        isRecordingRef.current = false;
        if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);

        if (speechRecognitionRef.current) {
            try { speechRecognitionRef.current.stop(); } catch (_e) {}
        }

        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
            mediaRecorderRef.current.stop();
        } else {
            // Mobile speech-only mode: give Android Chrome 850ms to flush final onresult
            setTimeout(() => {
                const transcriptToAnalyze = spokenArabicTranscriptRef.current.trim();
                executeRecitationAnalysis(transcriptToAnalyze);
            }, 850);
        }
    };

    const formatTimer = (seconds) => {
        const m = Math.floor(seconds / 60);
        const s = seconds % 60;
        return `${m}:${s < 10 ? '0' : ''}${s}`;
    };

    const currentSurahObj = surahs.find(s => s.id === selectedSurah);

    return (
        <div className="bg-[#E4ECE7] text-[#1D382B] rounded-3xl p-3 sm:p-6 shadow-2xl border border-emerald-900/15 max-w-5xl mx-auto font-sans relative overflow-hidden">
            {/* ── Top Bar: Title & Stats ── */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-emerald-900/10">
                <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-800 border border-emerald-300 flex items-center gap-1 shadow-xs">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse"></span>
                        HIDAYAH AI TUTOR
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100/80 text-amber-900 border border-amber-300">
                        🔥 1d Streak
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-teal-100/80 text-teal-900 border border-teal-300">
                        🎯 61% Avg (11 sessions)
                    </span>
                </div>

                {/* Reciter Dropdown */}
                <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
                    <div className="relative">
                        <select
                            value={selectedReciter}
                            onChange={(e) => {
                                setSelectedReciter(Number(e.target.value));
                                pauseAudio();
                            }}
                            className="bg-white/90 border border-emerald-900/20 rounded-xl px-3 py-1.5 text-xs font-bold text-emerald-950 focus:border-emerald-600 outline-none shadow-xs"
                        >
                            {RECITERS.map(r => (
                                <option key={r.id} value={r.id}>{r.name}</option>
                            ))}
                        </select>
                    </div>

                    {onClose && (
                        <button
                            onClick={onClose}
                            className="w-8 h-8 rounded-full bg-emerald-950/10 hover:bg-emerald-950/20 text-emerald-950 flex items-center justify-center font-bold text-sm transition-all"
                            title="Close Mushaf"
                        >
                            ✕
                        </button>
                    )}
                </div>
            </div>

            {/* ── Heading: Hidayah AI Mushaf Companion ── */}
            <div className="mt-2 mb-3">
                <h2 className="text-xl sm:text-2xl font-black text-emerald-950 tracking-tight flex items-center gap-2">
                    <span>📖</span> Hidayah AI Mushaf Companion
                </h2>
                <div className="flex items-center gap-2 text-xs text-emerald-800/80 mt-0.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                    <span>Global Quran Voice Auto-Detection &bull; Highlights Exact Page, Ayah & Mistake Places</span>
                </div>
            </div>

            {/* ── Mode Selection & Filter Pills ── */}
            <div className="bg-white/70 backdrop-blur-xs p-2.5 rounded-2xl border border-emerald-900/10 shadow-xs mb-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    {/* Reading vs Hifz Recall */}
                    <div className="inline-flex p-1 bg-emerald-950/5 rounded-xl border border-emerald-900/10 text-xs font-bold">
                        <button
                            onClick={() => setReadingMode('visible')}
                            className={`px-3 py-1 rounded-lg transition-all ${readingMode === 'visible' ? 'bg-emerald-800 text-white shadow-xs' : 'text-emerald-800/70 hover:text-emerald-950'}`}
                        >
                            Reading (Visible)
                        </button>
                        <button
                            onClick={() => setReadingMode('blurred')}
                            className={`px-3 py-1 rounded-lg transition-all ${readingMode === 'blurred' ? 'bg-emerald-800 text-white shadow-xs' : 'text-emerald-800/70 hover:text-emerald-950'}`}
                        >
                            Hifz Recall (Blurred)
                        </button>
                    </div>

                    {/* Filter Pills */}
                    <div className="flex items-center gap-1.5 flex-wrap text-xs">
                        <button
                            onClick={() => setFilterTiming('after')}
                            className={`px-2.5 py-1 rounded-lg font-bold border transition-all ${filterTiming === 'after' ? 'bg-emerald-800 text-white border-emerald-800' : 'bg-white/80 text-emerald-900 border-emerald-900/15'}`}
                        >
                            After Finish
                        </button>
                        <button
                            onClick={() => setFilterTiming('live')}
                            className={`px-2.5 py-1 rounded-lg font-bold border transition-all ${filterTiming === 'live' ? 'bg-emerald-800 text-white border-emerald-800' : 'bg-white/80 text-emerald-900 border-emerald-900/15'}`}
                        >
                            Live While Reciting
                        </button>
                        <button
                            onClick={() => setAutoDetect(!autoDetect)}
                            className={`px-2.5 py-1 rounded-lg font-bold border flex items-center gap-1.5 transition-all ${autoDetect ? 'bg-emerald-100 text-emerald-900 border-emerald-400' : 'bg-white/80 text-emerald-800/70 border-emerald-900/15'}`}
                        >
                            <span>Auto-Detect Surah & Ayah</span>
                            <span className={`text-[9px] px-1 py-0.2 rounded font-black ${autoDetect ? 'bg-emerald-700 text-white' : 'bg-gray-200 text-gray-700'}`}>
                                {autoDetect ? 'ON' : 'OFF'}
                            </span>
                        </button>
                    </div>
                </div>

                {/* Quick Passages Chips */}
                <div className="pt-2 border-t border-emerald-900/5">
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-[11px] no-scrollbar">
                        <span className="font-extrabold uppercase tracking-wide text-emerald-900/60 whitespace-nowrap mr-1">
                            Passages:
                        </span>
                        {QUICK_PASSAGES.map((qp, idx) => {
                            const isCurrent = selectedSurah === qp.surah && ayahFrom === qp.from;
                            return (
                                <button
                                    key={idx}
                                    onClick={() => handleSelectQuickPassage(qp)}
                                    className={`whitespace-nowrap px-2.5 py-0.5 rounded-full border text-xs font-semibold transition-all hover:scale-102 shadow-2xs ${
                                        isCurrent
                                            ? 'bg-emerald-800 text-white border-emerald-800'
                                            : 'bg-white/90 hover:bg-emerald-50 border-emerald-900/15 text-emerald-900'
                                    }`}
                                >
                                    <span className="font-mono text-[10px] mr-1 opacity-80">{qp.range}</span>
                                    <span>{qp.label}</span>
                                </button>
                            );
                        })}
                    </div>
                </div>
            </div>

            {/* ── Surah & Ayah Range Selector ── */}
            <div className="bg-white/80 p-3 rounded-2xl border border-emerald-900/10 shadow-xs mb-3 grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end">
                <div className="sm:col-span-2">
                    <label className="block text-[10px] font-extrabold uppercase tracking-wider text-emerald-900/70 mb-1">
                        Surah
                    </label>
                    <select
                        value={selectedSurah}
                        onChange={handleSurahChange}
                        className="w-full bg-white border border-emerald-900/20 rounded-xl px-3 py-1.5 text-xs font-bold text-emerald-950 focus:border-emerald-600 outline-none shadow-2xs"
                    >
                        {surahs.map(s => (
                            <option key={s.id} value={s.id}>
                                {s.id}. {s.name_simple} ({s.name_arabic})
                            </option>
                        ))}
                    </select>
                </div>

                <div>
                    <label className="block text-[10px] font-extrabold uppercase tracking-wider text-emerald-900/70 mb-1">
                        Ayah From
                    </label>
                    <input
                        type="number"
                        min="1"
                        max="286"
                        value={ayahFrom}
                        onChange={(e) => setAyahFrom(Math.max(1, Number(e.target.value)))}
                        className="w-full bg-white border border-emerald-900/20 rounded-xl px-3 py-1.5 text-xs font-bold text-emerald-950 focus:border-emerald-600 outline-none shadow-2xs"
                    />
                </div>

                <div>
                    <label className="block text-[10px] font-extrabold uppercase tracking-wider text-emerald-900/70 mb-1">
                        Ayah To
                    </label>
                    <div className="flex gap-2">
                        <input
                            type="number"
                            min="1"
                            max="286"
                            value={ayahTo}
                            onChange={(e) => setAyahTo(Math.max(ayahFrom, Number(e.target.value)))}
                            className="w-20 bg-white border border-emerald-900/20 rounded-xl px-3 py-1.5 text-xs font-bold text-emerald-950 focus:border-emerald-600 outline-none shadow-2xs"
                        />
                        <button
                            onClick={handleOpenInMushaf}
                            className="flex-1 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl px-3 py-1.5 text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-1 whitespace-nowrap"
                        >
                            <span>📖 Open</span>
                        </button>
                    </div>
                </div>
            </div>

            {/* ── Tap Mic & Recite Action Card ── */}
            <div className="bg-[#0B3B2B] text-white p-3.5 rounded-2xl shadow-md mb-3 flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="flex items-center gap-3 w-full sm:w-auto">
                    <div className={`w-11 h-11 rounded-2xl flex items-center justify-center transition-all ${isRecording ? 'bg-emerald-500/20 text-emerald-300 ring-2 ring-emerald-400/80 animate-pulse' : 'bg-emerald-700/80 text-emerald-200'}`}>
                        <span className="text-xl">🎙️</span>
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <span className="font-black text-sm tracking-wide">
                                {isAnalyzing ? 'Analyzing recitation & matching verse...' :
                                 isRecording ? 'Listening (Voice Detected)' : 'Tap Mic & Recite Any Verse'}
                            </span>
                            {isRecording ? (
                                <div className="flex items-center gap-2">
                                    <span className="font-mono text-xs font-black text-emerald-300">
                                        {formatTimer(recordingTime)}
                                    </span>
                                    {/* Animated audio equalizer waveform bars */}
                                    <div className="flex items-center gap-0.5 h-3">
                                        <span className="w-0.5 h-3 bg-emerald-400 animate-pulse"></span>
                                        <span className="w-0.5 h-1.5 bg-emerald-400 animate-pulse delay-75"></span>
                                        <span className="w-0.5 h-3.5 bg-emerald-400 animate-pulse delay-150"></span>
                                        <span className="w-0.5 h-2 bg-emerald-400 animate-pulse delay-100"></span>
                                    </div>
                                </div>
                            ) : isAnalyzing ? (
                                <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-amber-500 text-slate-900 animate-pulse">
                                    MATCHING...
                                </span>
                            ) : (
                                <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                                    Auto-Detect Ready
                                </span>
                            )}
                        </div>
                        <p className="text-[11px] text-emerald-200/80 font-medium">
                            {isRecording && spokenArabicTranscript
                                ? `🎙️ Hearing: "${spokenArabicTranscript.slice(-45)}"`
                                : isRecording
                                ? '● Live Recitation Detected: Recite aloud into your microphone...'
                                : speechDiagnostic
                                ? `⚠️ ${speechDiagnostic}`
                                : lastSpokenTranscript
                                ? `🎙️ Recognized: "${lastSpokenTranscript.slice(0, 50)}${lastSpokenTranscript.length > 50 ? '...' : ''}"`
                                : autoDetect
                                ? `Auto-detects any verse from all 114 Surahs. Target: ${lastCheckedText}`
                                : `Targeting selected Ayah: ${lastCheckedText}`}
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                    {/* Record toggle */}
                    <button
                        onClick={() => (isRecording ? stopRecording() : startRecording(false))}
                        disabled={isAnalyzing}
                        className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition-all shadow-sm ${
                            isRecording
                                ? 'bg-[#EF4444] hover:bg-red-600 text-white font-black shadow-lg shadow-red-500/30 ring-2 ring-red-400'
                                : 'bg-emerald-500 hover:bg-emerald-400 text-emerald-950 font-black'
                        } disabled:opacity-50`}
                    >
                        <span>{isRecording ? '● Finish & Check Recitation' : '▶ Start Reciting'}</span>
                    </button>

                    {/* Hear Sheikh Audio button */}
                    <button
                        onClick={() => {
                            if (isPlaying) pauseAudio();
                            else if (verses.length > 0) playVerse(activeVerseKey || verses[0].verse_key);
                        }}
                        className="px-3 py-2 bg-emerald-800/80 hover:bg-emerald-700 text-emerald-100 rounded-xl text-xs font-bold border border-emerald-600/40 flex items-center gap-1 transition-all"
                        title="Hear Sheikh Recitation"
                    >
                        <span>{isPlaying ? '⏸' : '🔊'}</span>
                        <span>Hear Sheikh</span>
                    </button>

                    {/* Speed Selector */}
                    <select
                        value={playbackSpeed}
                        onChange={(e) => {
                            const spd = Number(e.target.value);
                            setPlaybackSpeed(spd);
                            audioRef.current.playbackRate = spd;
                        }}
                        className="bg-emerald-800/80 text-emerald-100 text-xs font-bold rounded-xl px-2 py-2 border border-emerald-600/40 outline-none"
                    >
                        <option value={1.0}>1x</option>
                        <option value={1.25}>1.25x</option>
                        <option value={1.5}>1.5x</option>
                    </select>
                </div>
            </div>

            {/* ── Live Follow Active Bar (While Recording) ── */}
            {isRecording && (
                <div className="bg-[#0B3B2B]/90 text-white px-4 py-2 rounded-xl text-xs font-bold mb-3 flex items-center justify-between border border-emerald-500/30">
                    <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
                        <span className="text-emerald-300 uppercase tracking-wide text-[10px] font-black">● LIVE FOLLOW ACTIVE</span>
                        <span className="text-white/80 font-medium text-[11px]">
                            {spokenArabicTranscript ? `Hearing: "${spokenArabicTranscript.slice(-35)}"` : 'Listening for your opening words to locate passage...'}
                        </span>
                    </div>
                    <span className="text-[10px] font-bold px-2 py-0.5 bg-emerald-900 rounded text-emerald-200 uppercase">
                        Peek Page
                    </span>
                </div>
            )}

            {/* ── Recitation Accuracy Card (Exact Reference Design from Image 2) ── */}
            {evaluationResult && (
                <div className="bg-white rounded-2xl p-4 border border-emerald-900/10 shadow-sm mb-3 animate-in fade-in">
                    {/* Top Section: Square Percentage Badge + Surah Info + Stats Chips */}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                            {/* Score Square Badge (e.g. 78% or 100%) */}
                            <div className={`w-12 h-12 rounded-xl text-white font-black text-lg flex items-center justify-center shadow-xs ${
                                evaluationResult.accuracy >= 80 ? 'bg-emerald-600' :
                                evaluationResult.accuracy >= 60 ? 'bg-amber-500' : 'bg-rose-500'
                            }`}>
                                {evaluationResult.accuracy}%
                            </div>
                            <div>
                                <div className="flex items-center gap-2">
                                    <h3 className="font-extrabold text-sm sm:text-base text-slate-900">
                                        Surah {evaluationResult.surahTitle} ({evaluationResult.verseKey || evaluationResult.compareAyahNumber || '1'})
                                        {evaluationResult.ayatCount > 1 && (
                                            <span className="ml-1.5 text-xs font-bold text-emerald-700">
                                                ({evaluationResult.ayatCount} ayat)
                                            </span>
                                        )}
                                    </h3>
                                    {evaluationResult.isAutoDetected ? (
                                        <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-800 border border-emerald-300">
                                            ★ Auto-Detected
                                        </span>
                                    ) : (
                                        <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-teal-100 text-teal-800 border border-teal-300">
                                            Target Verse
                                        </span>
                                    )}
                                </div>
                                <p className="text-[11px] text-gray-500 font-medium">
                                    {evaluationResult.noSpeechDetected
                                        ? 'No Arabic speech was captured by your phone speech engine. Tap Retry with Audio AI Mode below.'
                                        : evaluationResult.accuracy >= 80
                                        ? 'MashaAllah! Excellent recitation accuracy, Makharij, and Tajweed alignment!'
                                        : 'Good effort! Review the red highlighted words on the Mushaf below and tap them to hear the Sheikh.'}
                                </p>
                                {evaluationResult.noSpeechDetected && (
                                    <button
                                        onClick={() => startRecording(true)}
                                        className="mt-2 px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-[11px] font-bold shadow-xs touch-manipulation"
                                    >
                                        🎙️ Retry with Audio AI Mode
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* Counts badges */}
                        <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                                ✓ {evaluationResult.correct} Correct
                            </span>
                            <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-800 border border-rose-300">
                                ✗ {evaluationResult.wrong} Wrong
                            </span>
                            <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-purple-100 text-purple-800 border border-purple-300">
                                ⊘ {evaluationResult.missed} Missed
                            </span>
                        </div>
                    </div>

                    {/* Tajweed Rules Present in This Ayah (Nasal/Ghunnah, Izhar, Idgham, Iqlab, Ikhfa, Madd, Qalqalah) */}
                    {evaluationResult.tajweedRules && evaluationResult.tajweedRules.length > 0 && (
                        <div className="mt-3 pt-2.5 border-t border-gray-100">
                            <div className="text-[10px] font-black uppercase tracking-wider text-emerald-900/70 mb-1.5">
                                🕌 Tajweed & Pronunciation Rules in This Ayah:
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                                {evaluationResult.tajweedRules.map((rule) => (
                                    <span
                                        key={rule.id}
                                        title={`${rule.makhraj} — ${rule.tip}`}
                                        className="px-2 py-1 rounded-lg text-[10px] font-bold bg-slate-50 border border-slate-200 text-slate-800 flex items-center gap-1.5"
                                    >
                                        <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: rule.color }}></span>
                                        <span>{rule.name}</span>
                                        <span className="text-[9px] px-1 py-0.2 rounded bg-emerald-100 text-emerald-900 font-extrabold">
                                            {rule.harakat}
                                        </span>
                                    </span>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Makharijul Huruf & Mistake Point Details */}
                    {detectedMistakesList.length > 0 && (
                        <div className="mt-3 p-3 bg-rose-50/90 border border-rose-200 rounded-xl space-y-2">
                            <div className="text-xs font-black text-rose-900 flex items-center gap-1.5">
                                <span>📍</span>
                                <span>Mistake Points & Makharijul Huruf Feedback (Tap Word to Hear Sheikh):</span>
                            </div>
                            <div className="space-y-1.5">
                                {detectedMistakesList.map((m, mIdx) => (
                                    <button
                                        key={mIdx}
                                        onClick={() => playVerse(m.verseKey)}
                                        className="w-full text-left px-3 py-2 bg-white hover:bg-rose-100/70 border border-rose-200 rounded-xl text-xs flex flex-wrap items-center justify-between gap-2 transition-all shadow-2xs touch-manipulation"
                                    >
                                        <div className="flex items-center gap-2">
                                            <span className="font-arabic text-lg font-bold text-rose-700">{m.word}</span>
                                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 font-extrabold">
                                                Word #{m.wordIndex}
                                            </span>
                                        </div>
                                        <div className="text-[11px] text-slate-700 flex flex-col sm:items-end">
                                            {m.makhrajHints && m.makhrajHints.length > 0 && (
                                                <span className="font-bold text-rose-800">Makhraj: {m.makhrajHints[0]}</span>
                                            )}
                                            {m.tajweedTip && (
                                                <span className="text-[10px] text-emerald-800 font-semibold">{m.tajweedTip}</span>
                                            )}
                                        </div>
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Audio Recitation Player & Compare with Sheikh */}
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-3 mt-3 border-t border-gray-100">
                        <div className="flex items-center gap-2 w-full sm:w-auto">
                            <span className="text-xs font-bold text-gray-700 shrink-0">Your Recitation:</span>
                            {recordedAudioUrl ? (
                                <audio
                                    ref={recordedAudioElementRef}
                                    controls
                                    src={recordedAudioUrl}
                                    className="h-8 w-full sm:max-w-[240px]"
                                />
                            ) : (
                                <span className="text-xs text-gray-500 font-mono">0:00 [Voice mode active]</span>
                            )}
                        </div>

                        <div className="flex items-center gap-2">
                            <button
                                onClick={() => {
                                    if (isPlaying) {
                                        pauseAudio();
                                        return;
                                    }
                                    if (activeVerseKeys && activeVerseKeys.length > 0) {
                                        playVerseSequence(activeVerseKeys);
                                    } else if (verses.length > 0) {
                                        playVerse(activeVerseKey || verses[0].verse_key);
                                    }
                                }}
                                className="px-3.5 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold rounded-xl shadow-xs flex items-center gap-1.5 transition-all touch-manipulation"
                            >
                                <span>
                                    {isPlaying
                                        ? '⏸ Stop Sheikh'
                                        : `▶ Compare with Sheikh (${evaluationResult.verseKey || evaluationResult.compareAyahNumber || '1'})`}
                                </span>
                            </button>
                            <span className="text-xs font-bold px-2 py-1 bg-gray-100 text-gray-700 rounded-lg">1x</span>
                        </div>
                    </div>
                </div>
            )}

            {/* ── Amber Mistakes in Ayat Alert with Re-Drill (From Image 2) ── */}
            {evaluationResult && evaluationResult.wrong > 0 && (
                <div className="mb-3 px-4 py-2.5 bg-amber-50 border border-amber-200 rounded-2xl flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2 text-amber-900 font-bold">
                        <span className="text-base text-amber-600">⚠</span>
                        <span>Mistakes in Ayat {evaluationResult.compareAyahNumber || 1}</span>
                    </div>
                    <button
                        onClick={() => {
                            const vk = evaluationResult.verseKey;
                            setActiveVerseKey(vk);
                            startRecording();
                        }}
                        className="px-3.5 py-1.5 bg-amber-500 hover:bg-amber-600 text-slate-900 font-black rounded-xl shadow-xs transition-all flex items-center gap-1.5"
                    >
                        <span>🔁 Drill Ayat {evaluationResult.compareAyahNumber || 1} Only</span>
                    </button>
                </div>
            )}

            {/* ── Tajweed Color Rules CSS (Matching Madinah Color-Coded Mushaf) ── */}
            <style>{`
                .tajweed-active tajweed.ghunnah,
                .tajweed-active tajweed.ikhafa,
                .tajweed-active tajweed.ikhafa_shafawi,
                .tajweed-active tajweed.idgham_ghunnah,
                .tajweed-active tajweed.iqlab { color: #16a34a; font-weight: 700; }
                .tajweed-active tajweed.madda_normal,
                .tajweed-active tajweed.madda_permissible,
                .tajweed-active tajweed.madda_obligatory,
                .tajweed-active tajweed.madda_necessary { color: #dc2626; font-weight: 700; }
                .tajweed-active tajweed.qalaqah { color: #0284c7; font-weight: 700; }
                .tajweed-active tajweed.ham_wasl,
                .tajweed-active tajweed.laam_shamsiyah,
                .tajweed-active tajweed.slnt,
                .tajweed-active tajweed.idgham_wo_ghunnah,
                .tajweed-active tajweed.idgham_mutajanisayn,
                .tajweed-active tajweed.idgham_mutaqaribayn { color: #94a3b8; }
                .tajweed-mistake tajweed { color: #b91c1c !important; }
            `}</style>

            {/* ── Madinah Mushaf Page View ── */}
            <div className="bg-[#0B3B2B] text-white rounded-t-2xl px-3 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-bold relative">
                <div className="flex items-center gap-2 flex-wrap">
                    {/* Zoom Controls */}
                    <div className="flex items-center gap-1 bg-emerald-900/60 px-2 py-1 rounded-lg border border-emerald-700/50 text-[11px]">
                        <button
                            onClick={() => setZoomLevel(z => Math.max(80, z - 10))}
                            className="px-1 hover:text-emerald-300 touch-manipulation"
                            title="Zoom Out"
                        >
                            −
                        </button>
                        <span className="font-mono">{zoomLevel}%</span>
                        <button
                            onClick={() => setZoomLevel(z => Math.min(140, z + 10))}
                            className="px-1 hover:text-emerald-300 touch-manipulation"
                            title="Zoom In"
                        >
                            +
                        </button>
                    </div>

                    {/* Tajweed Toggle Pill */}
                    <button
                        onClick={() => setTajweedEnabled(prev => !prev)}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-black border transition-all touch-manipulation ${
                            tajweedEnabled
                                ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-xs'
                                : 'bg-emerald-900/60 text-emerald-200 border-emerald-700/50'
                        }`}
                    >
                        ★ Tajweed: {tajweedEnabled ? 'Included' : 'Off'}
                    </button>

                    {/* Color Guide Dropdown Trigger */}
                    <div className="relative">
                        <button
                            onClick={() => setShowColorGuide(prev => !prev)}
                            className="px-2.5 py-1 bg-emerald-900/70 hover:bg-emerald-800 text-emerald-100 border border-emerald-700/60 rounded-lg text-[10px] flex items-center gap-1 touch-manipulation"
                        >
                            <span>🎨 Color Guide</span>
                            <span>▾</span>
                        </button>
                        {showColorGuide && (
                            <div className="absolute left-0 top-full mt-1.5 w-60 bg-white text-slate-900 rounded-xl shadow-xl border border-emerald-900/15 p-3 z-30 text-[11px] space-y-1.5">
                                <div className="font-black text-emerald-950 border-b border-gray-100 pb-1">Tajweed Color Key</div>
                                <div className="flex items-center gap-2"><span className="w-3 h-3 rounded-full bg-[#dc2626]"></span><span><b>Red:</b> Madd (Elongation)</span></div>
                                <div className="flex items-center gap-2"><span className="w-3 h-3 rounded-full bg-[#16a34a]"></span><span><b>Green:</b> Ghunnah / Ikhfa / Idgham</span></div>
                                <div className="flex items-center gap-2"><span className="w-3 h-3 rounded-full bg-[#0284c7]"></span><span><b>Blue:</b> Qalqalah (Echoing)</span></div>
                                <div className="flex items-center gap-2"><span className="w-3 h-3 rounded-full bg-[#94a3b8]"></span><span><b>Grey:</b> Silent / Hamzat Wasl</span></div>
                            </div>
                        )}
                    </div>

                    {/* Legend Chips */}
                    <div className="hidden lg:flex items-center gap-2 text-[10px]">
                        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-400"></span> Correct</span>
                        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-rose-500"></span> Mistake</span>
                        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-purple-400"></span> Skipped</span>
                        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-400"></span> Repeated</span>
                    </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                    {/* Translation Toggle & Selector */}
                    <div className="flex items-center gap-1 bg-emerald-900/60 p-0.5 rounded-xl border border-emerald-700/50">
                        <button
                            onClick={() => {
                                const next = !showTranslation;
                                setShowTranslation(next);
                                broadcastSync({ showTranslation: next });
                            }}
                            className={`px-2 py-1 rounded-lg text-[10px] font-black uppercase transition-all touch-manipulation ${showTranslation ? 'bg-emerald-500 text-emerald-950' : 'text-emerald-200'}`}
                        >
                            Meaning: {showTranslation ? 'ON' : 'OFF'}
                        </button>
                        {showTranslation && (
                            <select
                                value={selectedTranslationId}
                                onChange={(e) => {
                                    const tid = Number(e.target.value);
                                    setSelectedTranslationId(tid);
                                    broadcastSync({ selectedTranslationId: tid });
                                }}
                                className="bg-transparent text-[10px] font-bold text-emerald-100 outline-none px-1"
                            >
                                {TRANSLATIONS.map(t => (
                                    <option key={t.id} value={t.id} className="text-gray-900">{t.name}</option>
                                ))}
                            </select>
                        )}
                    </div>

                    {/* Page Navigator */}
                    <div className="flex items-center gap-1 bg-emerald-900/60 px-2 py-1 rounded-xl border border-emerald-700/50">
                        <button
                            onClick={() => {
                                if (currentPage > 1) {
                                    const prev = currentPage - 1;
                                    setCurrentPage(prev);
                                    broadcastSync({ page: prev });
                                }
                            }}
                            disabled={currentPage === 1}
                            className="px-1.5 hover:text-emerald-300 disabled:opacity-30 touch-manipulation"
                        >
                            ◀
                        </button>
                        <span className="font-mono text-[11px]">Page {currentPage} / 604</span>
                        <button
                            onClick={() => {
                                if (currentPage < 604) {
                                    const next = currentPage + 1;
                                    setCurrentPage(next);
                                    broadcastSync({ page: next });
                                }
                            }}
                            disabled={currentPage === 604}
                            className="px-1.5 hover:text-emerald-300 disabled:opacity-30 touch-manipulation"
                        >
                            ▶
                        </button>
                    </div>
                </div>
            </div>

            {/* ── Authentic Madinah Mushaf Leaf Frame ── */}
            <div className={`bg-[#FAF7EE] border-4 border-[#12583F] p-3 sm:p-8 relative min-h-[420px] sm:min-h-[500px] shadow-inner select-none transition-all ${tajweedEnabled ? 'tajweed-active' : ''}`}>
                {/* Double green interior border line */}
                <div className="absolute inset-1.5 sm:inset-3 border-2 border-[#12583F]/70 pointer-events-none rounded-sm"></div>

                {loading ? (
                    <div className="flex flex-col items-center justify-center py-28 gap-3">
                        <div className="w-12 h-12 border-4 border-emerald-800/20 border-t-emerald-800 rounded-full animate-spin"></div>
                        <div className="text-emerald-900 font-extrabold uppercase tracking-widest text-xs">
                            Loading Madinah Mushaf Page {currentPage}...
                        </div>
                    </div>
                ) : (
                    <div>
                        {/* Page Top Header Bar (Surahs on this page + Juz) */}
                        <div className="relative mb-4 flex items-center justify-between px-3 sm:px-6 py-1.5 border-b border-[#12583F]/30 text-xs sm:text-sm font-bold text-emerald-900">
                            <span>الجزء {Math.ceil(currentPage / 20)}</span>
                            <span>سورة {currentSurahObj?.name_arabic || 'القرآن'}</span>
                        </div>

                        {/* Verses Layout with Tajweed Colors & Prominent Red Mistake Highlighting */}
                        <div
                            className="w-full text-center text-justify dir-rtl mx-auto max-w-3xl leading-[2.5] sm:leading-[3.2]"
                            style={{ direction: 'rtl', textJustify: 'inter-word', fontSize: `${zoomLevel}%` }}
                        >
                            {verses.map((v, vIndex) => {
                                const isBlurred = readingMode === 'blurred' && !unblurredVerses[v.verse_key];
                                const isDetected = activeVerseKey === v.verse_key || activeVerseKeys.includes(v.verse_key);
                                const [vSurahIdStr, ayahNumber] = v.verse_key.split(':');
                                const vSurahId = Number(vSurahIdStr);
                                const vSurahObj = surahs.find(s => s.id === vSurahId);
                                const isSurahStart = ayahNumber === '1';
                                const hasActiveFocus = Boolean(activeVerseKey || activeVerseKeys.length > 0 || evaluationResult);

                                // Unified Tajweed-aligned word list
                                const wordsArray = getVerseWords(v);

                                return (
                                    <React.Fragment key={v.id || vIndex}>
                                        {/* Inline Surah Ornamental Banner & Bismillah at start of any Surah on this page */}
                                        {isSurahStart && (
                                            <div className="my-4 text-center" style={{ direction: 'rtl' }}>
                                                <div className="inline-block bg-[#FAF7EE] border-2 border-[#12583F] px-6 sm:px-14 py-1 rounded-lg shadow-xs relative mb-3">
                                                    <span className="absolute -left-2 top-1/2 -translate-y-1/2 text-[#12583F] text-xs">❖</span>
                                                    <span className="absolute -right-2 top-1/2 -translate-y-1/2 text-[#12583F] text-xs">❖</span>
                                                    <div className="text-xs sm:text-sm font-bold text-emerald-900 tracking-wider">
                                                        سورة {vSurahObj?.name_arabic || currentSurahObj?.name_arabic || ''}
                                                    </div>
                                                </div>
                                                {vSurahId !== 9 && vSurahId !== 1 && (
                                                    <div className="mb-3">
                                                        <span className="font-arabic text-xl sm:text-3xl text-emerald-950">
                                                            بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
                                                        </span>
                                                    </div>
                                                )}
                                            </div>
                                        )}

                                        <span
                                            onClick={() => {
                                                if (isBlurred) {
                                                    setUnblurredVerses(prev => ({ ...prev, [v.verse_key]: true }));
                                                }
                                                const vk = v.verse_key;
                                                setActiveVerseKey(vk);
                                                const sid = Number(vk.split(':')[0]);
                                                const anum = Number(vk.split(':')[1]);
                                                setSelectedSurah(sid);
                                                setAyahFrom(anum);
                                                setAyahTo(anum);
                                                const sObj = surahs.find(item => item.id === sid);
                                                setLastCheckedText(`${sObj?.name_simple || 'Surah'} (Ayah ${anum}) - Selected to recite`);
                                                playVerse(vk);
                                            }}
                                            className={`inline-block mx-0.5 sm:mx-1 px-1.5 rounded-xl cursor-pointer transition-all duration-200 relative touch-manipulation ${
                                                isDetected
                                                    ? 'bg-emerald-100/55 ring-2 ring-emerald-500 rounded-2xl shadow-xs opacity-100'
                                                    : hasActiveFocus
                                                    ? 'opacity-50 hover:opacity-100 hover:bg-emerald-50/40'
                                                    : 'opacity-100 hover:bg-emerald-50/50'
                                            } ${isBlurred ? 'blur-xs select-none opacity-60' : ''}`}
                                            title={`Ayah ${v.verse_key} (Click to listen)`}
                                        >
                                            {/* Word-level rendering with Tajweed colors & Red Mistake Highlight */}
                                            {wordsArray.map((wordObj, wIdx) => {
                                                const wordKey = `${v.verse_key}_${wIdx}`;
                                                const wordStatus = wordStatusMap[wordKey];
                                                const wordHtml = tajweedEnabled ? wordObj.html : wordObj.plain;
                                                
                                                if (wordStatus === 'mistake') {
                                                    return (
                                                        <span
                                                            key={wIdx}
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                playVerse(v.verse_key);
                                                            }}
                                                            className="tajweed-mistake relative inline-block mx-0.5 px-1.5 py-0.5 bg-rose-100 text-rose-700 font-arabic font-bold text-xl sm:text-3xl rounded-lg ring-2 ring-rose-500 border-b-2 border-rose-600 transition-all cursor-pointer shadow-xs hover:bg-rose-200"
                                                            title={`Mistake in: ${wordObj.plain} (Tap to hear Sheikh)`}
                                                        >
                                                            <span dangerouslySetInnerHTML={{ __html: wordHtml }} />
                                                        </span>
                                                    );
                                                }

                                                if (wordStatus === 'skipped') {
                                                    return (
                                                        <span
                                                            key={wIdx}
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                playVerse(v.verse_key);
                                                            }}
                                                            className="inline-block mx-0.5 px-1.5 py-0.5 bg-purple-100 text-purple-900 font-arabic font-bold text-xl sm:text-3xl rounded-lg cursor-pointer hover:bg-purple-200"
                                                            title={`Skipped word: ${wordObj.plain} (Tap to hear Sheikh)`}
                                                        >
                                                            <span dangerouslySetInnerHTML={{ __html: wordHtml }} />
                                                        </span>
                                                    );
                                                }

                                                let highlightClass = 'text-slate-900';
                                                if (wordStatus === 'correct') {
                                                    highlightClass = 'bg-[#DCFCE7] text-emerald-950 font-bold px-1.5 py-0.5 rounded-lg shadow-2xs';
                                                }

                                                return (
                                                    <span
                                                        key={wIdx}
                                                        className={`inline-block mx-0.5 font-arabic text-xl sm:text-3xl transition-all ${highlightClass}`}
                                                    >
                                                        <span dangerouslySetInnerHTML={{ __html: wordHtml }} />
                                                    </span>
                                                );
                                            })}

                                            {/* Numbered Ayah Rosette ۝ */}
                                            <span className="inline-flex items-center justify-center w-6 h-6 sm:w-8 sm:h-8 rounded-full border-2 border-emerald-800/40 text-[10px] sm:text-xs font-bold text-emerald-900 bg-amber-50/90 mx-1 align-middle shadow-2xs font-sans">
                                                {ayahNumber}
                                            </span>
                                        </span>

                                        {/* Inline Translation Display */}
                                        {showTranslation && v.translations && v.translations[0] && (
                                            <div
                                                className="my-3 p-2.5 bg-white/90 border-l-4 border-emerald-700 rounded-r-xl text-left text-xs sm:text-sm text-gray-800 leading-relaxed font-sans shadow-2xs"
                                                style={{ direction: 'ltr' }}
                                            >
                                                <div className="text-[10px] font-black uppercase text-emerald-800 mb-0.5">
                                                    Verse {v.verse_key} Translation:
                                                </div>
                                                <div dangerouslySetInnerHTML={{ __html: v.translations[0].text }} />
                                            </div>
                                        )}
                                    </React.Fragment>
                                );
                            })}
                        </div>

                        {/* Page Ruled Lines (Bottom ornament) */}
                        <div className="mt-8 space-y-3 opacity-25">
                            <div className="border-b border-[#12583F]"></div>
                            <div className="border-b border-[#12583F]"></div>
                            <div className="border-b border-[#12583F]"></div>
                        </div>

                        {/* Bottom Page Number in Arabic Numerals */}
                        <div className="text-center mt-6">
                            <div className="inline-block border border-[#12583F] px-4 py-0.5 rounded text-xs font-bold text-emerald-950 bg-white/70">
                                {currentPage}
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* ── Bottom Controls & Legend ── */}
            <div className="bg-white/80 rounded-b-2xl p-3 border-t border-emerald-900/10 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-3 text-[11px] font-medium text-gray-700">
                    <span className="flex items-center gap-1 font-bold text-emerald-700">
                        <span className="w-2 h-2 rounded-full bg-emerald-500"></span> Correct
                    </span>
                    <span className="flex items-center gap-1 font-bold text-rose-700">
                        <span className="w-2 h-2 rounded-full bg-rose-500"></span> Mistake (Red Badge)
                    </span>
                    <span className="flex items-center gap-1 font-bold text-purple-700">
                        <span className="w-2 h-2 rounded-full bg-purple-500"></span> Skipped
                    </span>
                    <span className="flex items-center gap-1 font-bold text-amber-700">
                        <span className="w-2 h-2 rounded-full bg-amber-500"></span> Repeated
                    </span>
                    <span className="text-gray-500 text-[10px] hidden sm:inline">
                        &bull; Tap any word or ayah rosette to hear the Sheikh
                    </span>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        onClick={() => handleClearAndReciteAgain(false)}
                        className="px-3.5 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl font-bold text-xs transition-all flex items-center gap-1.5 shadow-xs touch-manipulation"
                    >
                        <span>🔄 Clear & Recite Again</span>
                    </button>
                </div>
            </div>

            {/* ── Recurring Stumbles (Tap to load in Mushaf) ── */}
            <div className="bg-white/80 rounded-2xl p-3.5 border border-emerald-900/10 shadow-xs mt-3">
                <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-1.5 text-xs font-black text-emerald-950">
                        <span className="text-rose-600">⚠</span>
                        <span>Recurring Stumbles (Tap to load in Mushaf)</span>
                    </div>
                    <span className="text-[10px] text-gray-500">Word mistakes across practice sessions</span>
                </div>

                <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
                    {recurringStumbles.map((stumble, idx) => (
                        <button
                            key={idx}
                            onClick={() => playVerse(stumble.verseKey)}
                            className="whitespace-nowrap px-3 py-1 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-950 font-arabic text-sm transition-all flex items-center gap-1.5 shadow-2xs"
                            title={`Tap to hear Sheikh recite ${stumble.word}`}
                        >
                            <span className="text-xs font-sans font-bold px-1 py-0.2 rounded bg-rose-200/80 text-rose-800 text-[10px]">
                                {stumble.count}x
                            </span>
                            <span>{stumble.word}</span>
                        </button>
                    ))}
                </div>
            </div>

            {/* ── Recent Hidayah AI Sessions ── */}
            <div className="bg-white/90 rounded-2xl p-3.5 border border-emerald-900/10 shadow-xs mt-3">
                <div className="flex items-center justify-between mb-2.5">
                    <div className="flex items-center gap-1.5 text-xs font-black text-emerald-950">
                        <span>🕒</span>
                        <span>Recent Hidayah AI Sessions</span>
                    </div>
                    <span className="text-[10px] text-gray-500 font-medium">History of evaluated recitations</span>
                </div>

                <div className="space-y-2">
                    {recentSessions.map((session) => (
                        <div
                            key={session.id}
                            className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-slate-50/80 hover:bg-emerald-50/50 rounded-xl border border-gray-200 transition-all text-xs"
                        >
                            <div className="flex items-center gap-2.5">
                                <span className={`px-2 py-0.5 rounded-lg text-[10px] font-black ${
                                    session.accuracy >= 80 ? 'bg-emerald-100 text-emerald-800' :
                                    session.accuracy >= 50 ? 'bg-amber-100 text-amber-800' : 'bg-rose-100 text-rose-800'
                                }`}>
                                    {session.accuracy}%
                                </span>
                                <div>
                                    <div className="font-bold text-gray-900">
                                        Surah #{session.surahId} ({session.surahName}) (Ayat {session.ayatRange})
                                    </div>
                                    <div className="text-[10px] text-gray-500 font-medium">
                                        Page {session.page} &bull; {session.date}
                                    </div>
                                </div>
                            </div>

                            <div className="flex items-center gap-2">
                                <span className="text-[11px] font-mono font-bold text-gray-600">
                                    {session.words} words
                                </span>
                                <button
                                    onClick={() => {
                                        setCurrentPage(session.page);
                                        setSelectedSurah(session.surahId);
                                        const firstAyah = session.ayatRange.split('-')[0];
                                        setActiveVerseKey(`${session.surahId}:${firstAyah}`);
                                        broadcastSync({ page: session.page, surah: session.surahId, activeVerseKey: `${session.surahId}:${firstAyah}` });
                                    }}
                                    className="px-2.5 py-1 bg-white hover:bg-gray-100 border border-gray-300 text-gray-700 rounded-lg text-[11px] font-bold flex items-center gap-1 shadow-2xs"
                                >
                                    📖 View
                                </button>
                                <button
                                    onClick={() => {
                                        setCurrentPage(session.page);
                                        setSelectedSurah(session.surahId);
                                        const firstAyah = session.ayatRange.split('-')[0];
                                        setActiveVerseKey(`${session.surahId}:${firstAyah}`);
                                        setAyahFrom(Number(firstAyah));
                                        setAyahTo(Number(firstAyah));
                                        broadcastSync({ page: session.page, surah: session.surahId, activeVerseKey: `${session.surahId}:${firstAyah}` });
                                        startRecording();
                                    }}
                                    className="px-2.5 py-1 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-[11px] font-bold flex items-center gap-1 shadow-2xs"
                                >
                                    🔁 Re-drill
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};

export default QuranMushaf;
