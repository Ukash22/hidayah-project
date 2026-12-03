import React, { useEffect, useState, useRef, useCallback } from 'react';
import useWebSocket, { ReadyState } from 'react-use-websocket';
import { Excalidraw, exportToSvg } from '@excalidraw/excalidraw';
import "@excalidraw/excalidraw/index.css";
import "./whiteboard.css";
import { getAccess } from '../../services/tokenStore';
import { useToast, useConfirm } from '../../context/ToastContext';
import MathToolsPanel from './MathToolsPanel';
import LibraryPanel from './LibraryPanel';
import ExamPanel from './ExamPanel';
import QuranMushaf from '../QuranMushaf';
import ScientificCalculator from './ScientificCalculator';

// ── Floating Screen Share Stage ────────────────────────────────────────────
// Renders a draggable, resizable floating video window for screen shares.
// Shown to all participants: teacher sees their own preview; students see remote.
// Enhanced for mobile devices: touch drag/resize, responsive bounds, and maximize mode.
const FloatingScreenStage = ({ isLocalSharing, localStream, remoteSharer, onClose, onStopShare }) => {
    const videoRef = useRef(null);
    const containerRef = useRef(null);
    const [isMinimised, setIsMinimised] = React.useState(false);
    const [isExpanded, setIsExpanded] = React.useState(false);

    // Responsive initial size & position (fits mobile screens < 768px perfectly)
    const [size, setSize] = React.useState(() => {
        const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
        if (isMobile) {
            const w = Math.min(window.innerWidth - 20, 360);
            const h = Math.round((w * 9) / 16) + 38;
            return { w, h };
        }
        return { w: 420, h: 260 };
    });

    const [pos, setPos] = React.useState(() => {
        const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
        return isMobile ? { x: 10, y: 55 } : { x: 60, y: 60 };
    });

    // Attach the correct MediaStream to the <video> element with auto-play watchdog
    useEffect(() => {
        const videoEl = videoRef.current;
        if (!videoEl) return;
        const stream = isLocalSharing ? localStream : (remoteSharer?.stream || null);
        if (stream) {
            if (videoEl.srcObject !== stream) {
                videoEl.srcObject = stream;
            }
            const ensurePlay = () => {
                if (videoEl.paused) {
                    videoEl.play().catch(e => console.warn("Floating video play prevented:", e));
                }
            };
            ensurePlay();
            const vTracks = stream.getVideoTracks();
            vTracks.forEach(t => {
                t.addEventListener('unmute', ensurePlay);
                t.addEventListener('ended', ensurePlay);
            });
            const handleVis = () => {
                if (!document.hidden) ensurePlay();
            };
            document.addEventListener('visibilitychange', handleVis);
            return () => {
                vTracks.forEach(t => {
                    t.removeEventListener('unmute', ensurePlay);
                    t.removeEventListener('ended', ensurePlay);
                });
                document.removeEventListener('visibilitychange', handleVis);
            };
        }
    }, [isLocalSharing, localStream, remoteSharer, remoteSharer?.stream]);

    // ── Drag logic (supports both Mouse and Touch for mobile) ────────────────
    const startDrag = (e) => {
        if (e.target.closest('button')) return;
        if (isExpanded) return;
        const isTouch = Boolean(e.touches && e.touches.length > 0);
        const clientX = isTouch ? e.touches[0].clientX : e.clientX;
        const clientY = isTouch ? e.touches[0].clientY : e.clientY;

        const startX = clientX - pos.x;
        const startY = clientY - pos.y;

        const onMove = (ev) => {
            const cx = (ev.touches && ev.touches.length > 0) ? ev.touches[0].clientX : ev.clientX;
            const cy = (ev.touches && ev.touches.length > 0) ? ev.touches[0].clientY : ev.clientY;
            const maxX = Math.max(0, window.innerWidth - (isMinimised ? 220 : size.w) - 5);
            const maxY = Math.max(0, window.innerHeight - 40);
            setPos({
                x: Math.min(Math.max(5, cx - startX), maxX),
                y: Math.min(Math.max(5, cy - startY), maxY)
            });
        };

        const onEnd = () => {
            window.removeEventListener('mousemove', onMove);
            window.removeEventListener('mouseup', onEnd);
            window.removeEventListener('touchmove', onMove);
            window.removeEventListener('touchend', onEnd);
        };

        if (isTouch) {
            window.addEventListener('touchmove', onMove, { passive: false });
            window.addEventListener('touchend', onEnd);
        } else {
            window.addEventListener('mousemove', onMove);
            window.addEventListener('mouseup', onEnd);
        }
    };

    // ── Resize logic (supports both Mouse and Touch for mobile) ──────────────
    const startResize = (e) => {
        e.stopPropagation();
        if (e.cancelable) e.preventDefault();
        const isTouch = Boolean(e.touches && e.touches.length > 0);
        const clientX = isTouch ? e.touches[0].clientX : e.clientX;
        const clientY = isTouch ? e.touches[0].clientY : e.clientY;

        const startX = clientX;
        const startY = clientY;
        const startW = size.w;
        const startH = size.h;

        const onMove = (ev) => {
            const cx = (ev.touches && ev.touches.length > 0) ? ev.touches[0].clientX : ev.clientX;
            const cy = (ev.touches && ev.touches.length > 0) ? ev.touches[0].clientY : ev.clientY;
            const maxW = Math.max(220, window.innerWidth - pos.x - 10);
            const maxH = Math.max(140, window.innerHeight - pos.y - 10);
            setSize({
                w: Math.min(Math.max(220, startW + cx - startX), maxW),
                h: Math.min(Math.max(140, startH + cy - startY), maxH)
            });
        };

        const onEnd = () => {
            window.removeEventListener('mousemove', onMove);
            window.removeEventListener('mouseup', onEnd);
            window.removeEventListener('touchmove', onMove);
            window.removeEventListener('touchend', onEnd);
        };

        if (isTouch) {
            window.addEventListener('touchmove', onMove, { passive: false });
            window.addEventListener('touchend', onEnd);
        } else {
            window.addEventListener('mousemove', onMove);
            window.addEventListener('mouseup', onEnd);
        }
    };

    const sharerName = isLocalSharing ? 'Your Screen' : (remoteSharer?.name || 'Screen Share');

    // Dynamic style based on expanded state
    const currentStyle = isExpanded
        ? {
            position: 'fixed',
            left: 8,
            top: 50,
            width: 'calc(100vw - 16px)',
            height: 'calc(100vh - 110px)',
            zIndex: 5500,
            userSelect: 'none'
        }
        : {
            position: 'fixed',
            left: pos.x,
            top: pos.y,
            width: isMinimised ? 220 : size.w,
            zIndex: 5500,
            userSelect: 'none'
        };

    return (
        <div
            ref={containerRef}
            style={currentStyle}
            className="rounded-2xl overflow-hidden shadow-2xl border border-purple-500/50 bg-slate-950 flex flex-col animate-in fade-in zoom-in-95 duration-200"
        >
            {/* Title bar with drag handle */}
            <div
                className="flex items-center justify-between px-3 py-2 bg-purple-950/90 cursor-grab active:cursor-grabbing select-none"
                style={{ touchAction: 'none' }}
                onMouseDown={startDrag}
                onTouchStart={startDrag}
            >
                <div className="flex items-center gap-2 min-w-0">
                    <span className="w-2 h-2 rounded-full bg-purple-400 animate-pulse flex-shrink-0" />
                    <span className="text-[11px] font-bold text-purple-200 uppercase tracking-wider truncate max-w-[130px] sm:max-w-[200px]">
                        🖥️ {sharerName}
                    </span>
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                    {/* Maximize / Restore Toggle (especially useful on mobile) */}
                    <button
                        onClick={() => setIsExpanded(p => !p)}
                        className="w-6 h-6 rounded-lg bg-purple-800/80 hover:bg-purple-700 text-purple-200 hover:text-white text-[10px] font-bold transition-all flex items-center justify-center"
                        title={isExpanded ? 'Restore Size' : 'Maximize Screen Share'}
                    >
                        {isExpanded ? '🗗' : '🗖'}
                    </button>
                    {!isExpanded && (
                        <button
                            onClick={() => setIsMinimised(p => !p)}
                            className="w-6 h-6 rounded-lg bg-slate-700/80 hover:bg-slate-600 text-slate-300 hover:text-white text-[10px] font-bold transition-all flex items-center justify-center"
                            title={isMinimised ? 'Expand' : 'Minimise'}
                        >
                            {isMinimised ? '▲' : '▼'}
                        </button>
                    )}
                    {onStopShare && (
                        <button
                            onClick={onStopShare}
                            className="w-6 h-6 rounded-lg bg-rose-600/80 hover:bg-rose-500 text-white text-[10px] font-bold transition-all flex items-center justify-center"
                            title="Stop sharing"
                        >
                            ⏹
                        </button>
                    )}
                    <button
                        onClick={onClose}
                        className="w-6 h-6 rounded-lg bg-slate-700/80 hover:bg-slate-500 text-slate-300 hover:text-white text-[10px] font-bold transition-all flex items-center justify-center"
                        title="Hide (does not stop share)"
                    >
                        ✕
                    </button>
                </div>
            </div>

            {/* Video area */}
            {!isMinimised && (
                <div
                    className="relative bg-black flex-1 min-h-0 flex items-center justify-center overflow-hidden"
                    style={{ height: isExpanded ? 'calc(100% - 36px)' : size.h - 36 }}
                >
                    <video
                        ref={videoRef}
                        autoPlay
                        playsInline
                        muted
                        className="w-full h-full object-contain"
                    />
                    {/* Resize handle (only visible when not maximized) */}
                    {!isExpanded && (
                        <div
                            onMouseDown={startResize}
                            onTouchStart={startResize}
                            style={{
                                background: 'linear-gradient(135deg, transparent 50%, #a855f7 50%)',
                                touchAction: 'none'
                            }}
                            className="absolute bottom-0 right-0 w-6 h-6 cursor-se-resize opacity-60 hover:opacity-100 flex items-end justify-end p-0.5"
                            title="Drag to resize"
                        />
                    )}
                </div>
            )}
        </div>
    );
};

const ExcalidrawWhiteboard = ({ 
    roomId, 
    role, 
    userName,
    userId,
    screenShareState,
    onToggleScreenShare 
}) => {
    const toast = useToast();
    const confirm = useConfirm();
    const [excalidrawAPI, setExcalidrawAPI] = useState(null);
    const [activeTab, setActiveTab] = useState('my_board');
    const [isScreenStageClosed, setIsScreenStageClosed] = useState(false);

    const normalizedRole = (role || 'STUDENT').toUpperCase();
    const isTutorOrAdmin = normalizedRole === 'TUTOR' || normalizedRole === 'ADMIN';

    const clientIdRef = useRef(null);
    if (!clientIdRef.current) {
        clientIdRef.current = userId 
            ? `usr_${userId}` 
            : `${(userName || 'student').toLowerCase().replace(/\s+/g, '_')}_${Math.random().toString(36).substr(2, 6)}`;
    }

    // Re-open floating screen stage whenever a new screen share begins
    const activeScreenSharer = screenShareState?.remoteScreenSharer;
    const isLocalSharing = screenShareState?.isScreenSharing;
    useEffect(() => {
        if (activeScreenSharer || isLocalSharing) {
            setIsScreenStageClosed(false);
        }
    }, [activeScreenSharer?.peerId, isLocalSharing]);

    // ── Multi-page state ──────────────────────────────────────────────────
    const [pages, setPages] = useState([{ id: 'page-1', name: 'Page 1', elements: [] }]);
    const [currentPageIdx, setCurrentPageIdx] = useState(0);
    const pagesRef = useRef(pages);
    const currentPageIdxRef = useRef(0);
    useEffect(() => { pagesRef.current = pages; }, [pages]);
    useEffect(() => { currentPageIdxRef.current = currentPageIdx; }, [currentPageIdx]);

    const saveCurrentPageElements = useCallback(() => {
        if (!excalidrawAPI) return;
        const elements = excalidrawAPI.getSceneElements();
        const idx = currentPageIdxRef.current;
        setPages(prev => prev.map((p, i) => i === idx ? { ...p, elements } : p));
        pagesRef.current = pagesRef.current.map((p, i) => i === idx ? { ...p, elements } : p);
    }, [excalidrawAPI]);

    const broadcastTeacherSnapshotRef = useRef(null);

    const goToPage = useCallback((idx) => {
        if (!excalidrawAPI) return;
        saveCurrentPageElements();
        const target = pagesRef.current[idx];
        if (!target) return;
        currentPageIdxRef.current = idx;
        setCurrentPageIdx(idx);
        const targetElements = target.elements || [];
        excalidrawAPI.updateScene({ elements: targetElements });
        if ((roleRef.current === 'TUTOR' || roleRef.current === 'ADMIN') && activeTabRef.current === 'my_board') {
            broadcastTeacherSnapshotRef.current?.(targetElements, true);
        }
    }, [excalidrawAPI, saveCurrentPageElements]);

    const handleAddPage = useCallback(() => {
        if (!excalidrawAPI) return;
        saveCurrentPageElements();
        const newIdx = pagesRef.current.length;
        const newPage = { id: `page-${Date.now()}`, name: `Page ${newIdx + 1}`, elements: [] };
        setPages(prev => [...prev, newPage]);
        pagesRef.current = [...pagesRef.current, newPage];
        currentPageIdxRef.current = newIdx;
        setCurrentPageIdx(newIdx);
        excalidrawAPI.updateScene({ elements: [] });
        if ((roleRef.current === 'TUTOR' || roleRef.current === 'ADMIN') && activeTabRef.current === 'my_board') {
            broadcastTeacherSnapshotRef.current?.([], true);
        }
        toast.success(`Page ${newIdx + 1} added!`);
    }, [excalidrawAPI, saveCurrentPageElements, toast]);

    const handlePrevPage = useCallback(() => {
        if (currentPageIdxRef.current > 0) goToPage(currentPageIdxRef.current - 1);
    }, [goToPage]);

    const handleNextPage = useCallback(() => {
        if (currentPageIdxRef.current < pagesRef.current.length - 1) goToPage(currentPageIdxRef.current + 1);
    }, [goToPage]);
    // ─────────────────────────────────────────────────────────────────────

    const [studentThumbnails, setStudentThumbnails] = useState({});
    const [activeStudentId, setActiveStudentId] = useState(null);
    const [teacherBoardSnapshot, setTeacherBoardSnapshot] = useState(null);
    const [teacherPages, setTeacherPages] = useState([{ id: 'page-1', name: 'Page 1', elements: [] }]);
    const [teacherPageIdx, setTeacherPageIdx] = useState(0);
    const teacherPageIdxRef = useRef(0);
    const tutorOwnBoardRef = useRef(null);
    const accumulatedTeacherFilesRef = useRef({});
    const [hasUnseenTeacherUpdates, setHasUnseenTeacherUpdates] = useState(false);

    useEffect(() => { teacherPageIdxRef.current = teacherPageIdx; }, [teacherPageIdx]);

    const [isLocked, setIsLocked] = useState(false);
    const [isSlowMode, setIsSlowMode] = useState(false);
    const [studentReaction, setStudentReaction] = useState(null);
    const lastSyncTime = useRef(0);
    const [teacherViewAPI, setTeacherViewAPI] = useState(null);
    const teacherViewAPIRef = useRef(null);
    const [showMathTools, setShowMathTools] = useState(false);
    const [showLibrary, setShowLibrary] = useState(false);
    const [showExamPanel, setShowExamPanel] = useState(false);
    const [examTimer, setExamTimer] = useState(0);
    const [isExamActive, setIsExamActive] = useState(false);
    // New feature states
    const [showQuranMushaf, setShowQuranMushaf] = useState(false);
    const [syncedQuranState, setSyncedQuranState] = useState(null);
    const [showCalculator, setShowCalculator] = useState(false);
    // Pen size & color
    const [penSize, setPenSize] = useState(2);
    const [penColor, setPenColor] = useState('#1e293b');
    // Student exam question display
    const [examQuestion, setExamQuestion] = useState(null);
    // Vertical Left-Hand Toolbar states
    const [showPagesMenu, setShowPagesMenu] = useState(false);
    const [showPenSizeMenu, setShowPenSizeMenu] = useState(false);
    const [showColorMenu, setShowColorMenu] = useState(false);
    const [showTextMenu, setShowTextMenu] = useState(false);
    const [boardTextValue, setBoardTextValue] = useState('');
    const [boardTextSize, setBoardTextSize] = useState(28);
    const [isLeftToolbarOpen, setIsLeftToolbarOpen] = useState(true);
    const [activeTool, setActiveTool] = useState('freedraw');

    const handleActivateEraser = useCallback(() => {
        if (excalidrawAPI) {
            excalidrawAPI.setActiveTool({ type: 'eraser' });
            setActiveTool('eraser');
        }
    }, [excalidrawAPI]);

    const handleActivatePen = useCallback(() => {
        if (excalidrawAPI) {
            excalidrawAPI.setActiveTool({ type: 'freedraw' });
            setActiveTool('freedraw');
        }
    }, [excalidrawAPI]);

    const handleAddTextToBoard = useCallback(() => {
        const text = boardTextValue.trim();
        if (!text || !excalidrawAPI) return;
        const appState = excalidrawAPI.getAppState?.() || {};
        const zoom = appState.zoom?.value || 1;
        const width = appState.width || 800;
        const height = appState.height || 500;
        const centerX = -(appState.scrollX || 0) + width / (2 * zoom) - 120;
        const centerY = -(appState.scrollY || 0) + height / (2 * zoom) - 24;
        const lines = text.split('\n');
        const estWidth = Math.max(140, ...lines.map(l => l.length * boardTextSize * 0.6));
        const estHeight = Math.max(boardTextSize * 1.4, lines.length * boardTextSize * 1.35);

        const newTextElement = {
            id: `text-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            type: 'text',
            x: centerX,
            y: centerY,
            width: estWidth,
            height: estHeight,
            angle: 0,
            strokeColor: penColor,
            backgroundColor: 'transparent',
            fillStyle: 'hachure',
            strokeWidth: 1,
            strokeStyle: 'solid',
            roughness: 0,
            opacity: 100,
            groupIds: [],
            frameId: null,
            roundness: null,
            seed: Math.floor(Math.random() * 100000),
            version: 1,
            versionNonce: Math.floor(Math.random() * 100000),
            isDeleted: false,
            boundElements: null,
            updated: Date.now(),
            link: null,
            locked: false,
            text,
            fontSize: boardTextSize,
            fontFamily: 1,
            textAlign: /[\u0600-\u06FF]/.test(text) ? 'right' : 'left',
            verticalAlign: 'top',
            baseline: Math.round(boardTextSize * 0.85),
            containerId: null,
            originalText: text,
            lineHeight: 1.25
        };

        const currentEls = excalidrawAPI.getSceneElements?.() || [];
        excalidrawAPI.updateScene({
            elements: [...currentEls, newTextElement]
        });
        setBoardTextValue('');
        setShowTextMenu(false);
        toast.success('Text added to whiteboard!');
    }, [boardTextValue, boardTextSize, penColor, excalidrawAPI, toast]);

    // ── Stable refs for values used inside draw hot-path ─────────────────
    // Using refs avoids re-creating handleBoardChange on every render,
    // which would cause Excalidraw to re-attach onChange and shake the canvas.
    const roleRef        = useRef((role || 'STUDENT').toUpperCase());
    const isSlowModeRef  = useRef(false);
    const readyStateRef  = useRef(ReadyState.UNINSTANTIATED);
    const excalidrawAPIRef = useRef(null);
    const sendMessageRef = useRef(null);
    const userNameRef    = useRef(userName);
    const activeStudentIdRef = useRef(activeStudentId);
    const activeTabRef   = useRef(activeTab);

    useEffect(() => { roleRef.current = (role || 'STUDENT').toUpperCase(); }, [role]);
    useEffect(() => { isSlowModeRef.current = isSlowMode; }, [isSlowMode]);
    useEffect(() => { userNameRef.current = userName; },  [userName]);
    useEffect(() => { activeStudentIdRef.current = activeStudentId; }, [activeStudentId]);
    useEffect(() => { activeTabRef.current = activeTab; }, [activeTab]);

    // Thumbnail export debounce — heavy SVG work runs off the draw hot-path
    const thumbDebounceRef = useRef(null);
    const pendingElementsRef = useRef(null);

    // Coaching bidirectional sync protection (prevents stale student thumbnails from wiping tutor's coaching strokes)
    const isApplyingRemoteUpdateRef = useRef(false);
    const coachingPushTimerRef = useRef(null);
    const tutorCoachingLastDrawnRef = useRef(0);

    const mergeBoardElements = (localEls = [], remoteEls = []) => {
        const map = new Map();
        for (const el of localEls) {
            if (el && el.id) map.set(el.id, el);
        }
        for (const el of remoteEls) {
            if (!el || !el.id) continue;
            const existing = map.get(el.id);
            if (!existing || (el.version || 0) > (existing.version || 0)) {
                map.set(el.id, el);
            }
        }
        return Array.from(map.values());
    };

    // Trailing-edge sync & version tracking to guarantee the last stroke is always sent and avoid duplicate renders
    const syncTrailingTimerRef  = useRef(null);
    const latestElementsRef     = useRef(null);
    const lastSentVersionRef    = useRef(0);
    const lastSentLengthRef     = useRef(0);
    const lastAppliedVersionRef = useRef(0);
    const lastAppliedLengthRef  = useRef(0);
    const lastSentElementMapRef = useRef(new Map());
    const sentTeacherFileIdsRef = useRef(new Set());
    const sentStudentFileIdsRef = useRef(new Set());
    const lastObservedSigRef    = useRef('');
    const lastThumbSigRef       = useRef('');
    const teacherPagesRef       = useRef(teacherPages);
    useEffect(() => { teacherPagesRef.current = teacherPages; }, [teacherPages]);

    // Cleanup pending timers on unmount
    useEffect(() => {
        return () => {
            if (syncTrailingTimerRef.current) clearTimeout(syncTrailingTimerRef.current);
            if (thumbDebounceRef.current) clearTimeout(thumbDebounceRef.current);
        };
    }, []);

    // Timer logic
    useEffect(() => {
        let interval;
        if (isExamActive && examTimer > 0) {
            interval = setInterval(() => {
                setExamTimer(prev => prev - 1);
            }, 1000);
        } else if (examTimer === 0 && isExamActive) {
             
            setIsExamActive(false);
            if (role === 'STUDENT') toast.warning('Exam time is up! Please stop writing.');
        }
        return () => clearInterval(interval);
    }, [isExamActive, examTimer, role, toast]);

    const handleAssignExam = (elements, duration) => {
        sendMessage(JSON.stringify({ 
            type: 'command', 
            action: 'assign_exam', 
            snapshot: elements, 
            duration: duration 
        }));
        setExamTimer(duration * 60);
        setIsExamActive(true);
        if (role === 'TUTOR' || role === 'ADMIN') setActiveTab('my_class');
        toast.success(`Exam assigned for ${duration} minutes!`);
    };

    // Auto-fit Teacher's Live Board content inside student's phone/tablet viewport without needing manual drag
    const fitTeacherBoardToViewport = useCallback((api, elements) => {
        if (!api || !elements || elements.length === 0) return;
        const visibleEls = elements.filter(el => el && !el.isDeleted);
        if (visibleEls.length === 0) return;
        requestAnimationFrame(() => {
            try {
                api.scrollToContent(visibleEls, {
                    fitToViewport: true,
                    viewportZoomFactor: 0.88,
                    animate: false
                });
            } catch (_e) {}
        });
    }, []);

    // Sync teacher board view for students (including files and images)
    useEffect(() => {
        teacherViewAPIRef.current = teacherViewAPI;
        if (teacherViewAPI) {
            const files = Object.values(accumulatedTeacherFilesRef.current);
            if (files.length > 0) {
                try { teacherViewAPI.addFiles(files); } catch (_e) {}
            }
            if (teacherBoardSnapshot) {
                teacherViewAPI.updateScene({ elements: teacherBoardSnapshot });
                fitTeacherBoardToViewport(teacherViewAPI, teacherBoardSnapshot);
            }
        }
    }, [teacherViewAPI, teacherBoardSnapshot, fitTeacherBoardToViewport]);

    // ── Optimised board sync ──────────────────────────────────────────────
    //
    // KEY FIXES for shaking / delay:
    //   1. useCallback with EMPTY deps — function reference never changes, so
    //      Excalidraw never re-attaches onChange (which caused the shake).
    //   2. All volatile values (role, readyState, isSlowMode) are read from
    //      refs, not closures, so no stale data and no extra re-renders.
    //   3. Tutor sync at 120 ms (was 800 ms) for near-real-time feel.
    //   4. exportToSvg (heavy!) is moved to a 1 500 ms debounced idle task
    //      so it never blocks a drawing stroke.
    //
    const broadcastTeacherSnapshot = useCallback((elements, force = false, includeAllFiles = false) => {
        if (!elements || readyStateRef.current !== ReadyState.OPEN) return;

        const prevMap = lastSentElementMapRef.current;
        const nextMap = new Map();
        const changedElements = [];
        let totalVersion = 0;

        for (let i = 0; i < elements.length; i++) {
            const el = elements[i];
            if (!el || !el.id) continue;
            const vKey = `${el.version || 0}:${el.versionNonce || 0}:${el.isDeleted ? 1 : 0}`;
            totalVersion += (el.version || 0) + (el.versionNonce || 0);
            nextMap.set(el.id, vKey);
            if (prevMap.get(el.id) !== vKey) {
                changedElements.push(el);
            }
        }

        const deletedIds = [];
        if (prevMap.size > 0) {
            for (const oldId of prevMap.keys()) {
                if (!nextMap.has(oldId)) {
                    deletedIds.push(oldId);
                }
            }
        }

        if (!force && changedElements.length === 0 && deletedIds.length === 0) {
            return;
        }

        lastSentVersionRef.current = totalVersion;
        lastSentLengthRef.current = elements.length;
        lastSentElementMapRef.current = nextMap;
        lastSyncTime.current = Date.now();

        const api = excalidrawAPIRef.current;
        const allFiles = api?.getFiles ? api.getFiles() : {};
        const filesToSend = {};
        for (const [fid, fdata] of Object.entries(allFiles)) {
            if (includeAllFiles || !sentTeacherFileIdsRef.current.has(fid)) {
                filesToSend[fid] = fdata;
                sentTeacherFileIdsRef.current.add(fid);
            }
        }

        const activeIdx = currentPageIdxRef.current;
        const updatedPages = pagesRef.current.map((p, i) =>
            i === activeIdx ? { ...p, elements } : p
        );
        pagesRef.current = updatedPages;

        if (force) {
            sendMessageRef.current?.(JSON.stringify({
                type: 'draw',
                is_teacher_snapshot: true,
                snapshot: elements,
                pages: updatedPages,
                activePageIdx: activeIdx,
                files: filesToSend
            }));
        } else {
            const deltaPayload = {
                type: 'draw',
                is_teacher_delta: true,
                delta: changedElements,
                deletedIds,
                activePageIdx: activeIdx,
                pageCount: updatedPages.length
            };
            if (Object.keys(filesToSend).length > 0) {
                deltaPayload.files = filesToSend;
            }
            sendMessageRef.current?.(JSON.stringify(deltaPayload));
        }
    }, []);
    broadcastTeacherSnapshotRef.current = broadcastTeacherSnapshot;

    const scheduleThumbnailExport = useCallback((force = false) => {
        // Debounce: cancel any pending export and schedule a new one
        if (thumbDebounceRef.current) clearTimeout(thumbDebounceRef.current);
        const delayMs = isSlowModeRef.current ? 5000 : 1200;
        thumbDebounceRef.current = setTimeout(async () => {
            const api = excalidrawAPIRef.current;
            if (!api || readyStateRef.current !== ReadyState.OPEN) return;
            const elements = pendingElementsRef.current || api.getSceneElements() || [];

            let sigVer = 0;
            for (let i = 0; i < elements.length; i++) {
                sigVer += (elements[i].version || 0) + (elements[i].versionNonce || 0);
            }
            const thumbSig = `${elements.length}:${sigVer}`;
            if (!force && thumbSig === lastThumbSigRef.current) return;
            lastThumbSigRef.current = thumbSig;

            const myName = userNameRef.current || 'Student';
            const myClientId = clientIdRef.current || myName;
            const allFiles = api.getFiles ? api.getFiles() : {};
            const newFiles = {};
            for (const [fid, fdata] of Object.entries(allFiles)) {
                if (force || !sentStudentFileIdsRef.current.has(fid)) {
                    newFiles[fid] = fdata;
                    sentStudentFileIdsRef.current.add(fid);
                }
            }

            try {
                let svgHtml = '';
                if (elements.length > 0) {
                    const svgElement = await exportToSvg({
                        elements,
                        appState: api.getAppState(),
                        files: allFiles
                    });
                    svgHtml = svgElement.outerHTML;
                }
                if (sendMessageRef.current) {
                    sendMessageRef.current(JSON.stringify({
                        type: 'draw',
                        is_thumbnail: true,
                        clientId: myClientId,
                        name: myName,
                        svg: svgHtml,
                        snapshot: elements,
                        files: newFiles,
                        isEmpty: elements.length === 0,
                        updatedAt: Date.now()
                    }));
                }
            } catch (_e) {
                if (sendMessageRef.current) {
                    sendMessageRef.current(JSON.stringify({
                        type: 'draw',
                        is_thumbnail: true,
                        clientId: myClientId,
                        name: myName,
                        svg: '',
                        snapshot: elements,
                        files: newFiles,
                        isEmpty: elements.length === 0,
                        updatedAt: Date.now()
                    }));
                }
            }
        }, delayMs);
    }, []);

    // WebSocket URL Calculation — includes JWT for server-side auth
    const socketUrl = React.useMemo(() => {
        const apiBase = import.meta.env.VITE_API_BASE_URL || 'https://hidayah-backend1.onrender.com';
        // Detect local dev and use ws:// for localhost, wss:// for production
        let base;
        if (import.meta.env.DEV) {
            base = 'ws://localhost:8000';
        } else {
            base = apiBase.startsWith('https')
                ? apiBase.replace('https://', 'wss://')
                : apiBase.replace('http://', 'ws://');
        }
        const cleanBase = base.endsWith('/') ? base.slice(0, -1) : base;
        const token = getAccess() || '';
        return `${cleanBase}/ws/board/${roomId}/${token ? `?token=${encodeURIComponent(token)}` : ''}`;
    }, [roomId]);

    const { sendMessage, lastMessage, readyState } = useWebSocket(socketUrl, {
        shouldReconnect: () => true,
        reconnectAttempts: 50,
        reconnectInterval: 3000,
        heartbeat: {
            message: JSON.stringify({ type: 'ping' }),
            interval: 20000,
            timeout: 60000,
        },
        onOpen: () => {
            console.log("✅ Board WS Connected:", socketUrl);
            const currentRole = (roleRef.current || 'STUDENT').toUpperCase();
            const myName = userNameRef.current || (currentRole === 'STUDENT' ? 'Student' : 'Tutor');
            const myClientId = clientIdRef.current || myName;

            sendMessageRef.current?.(JSON.stringify({
                type: 'command',
                action: 'presence',
                clientId: myClientId,
                name: myName,
                role: currentRole,
                timestamp: Date.now()
            }));

            if (currentRole === 'TUTOR' || currentRole === 'ADMIN') {
                sendMessageRef.current?.(JSON.stringify({
                    type: 'command',
                    action: 'request_student_boards'
                }));
            }
        },
        onError: (e) => console.error("❌ Board WS Error:", e),
    });

    // Keep refs in sync with live values so the draw callback never goes stale
    useEffect(() => { sendMessageRef.current = sendMessage; }, [sendMessage]);
    useEffect(() => { readyStateRef.current = readyState; },   [readyState]);

    // Send presence announcement whenever WebSocket connects / reconnects + periodic heartbeat
    useEffect(() => {
        if (readyState !== ReadyState.OPEN) return;

        const sendPresence = () => {
            if (readyStateRef.current !== ReadyState.OPEN || !sendMessageRef.current) return;
            const currentRole = (roleRef.current || 'STUDENT').toUpperCase();
            const myName = userNameRef.current || (currentRole === 'STUDENT' ? 'Student' : 'Tutor');
            const myClientId = clientIdRef.current || myName;

            sendMessageRef.current(JSON.stringify({
                type: 'command',
                action: 'presence',
                clientId: myClientId,
                name: myName,
                role: currentRole,
                timestamp: Date.now()
            }));

            if (currentRole === 'TUTOR' || currentRole === 'ADMIN') {
                sendMessageRef.current(JSON.stringify({
                    type: 'command',
                    action: 'request_student_boards'
                }));
                const api = excalidrawAPIRef.current;
                const elems = latestElementsRef.current || (api ? api.getSceneElements() : null);
                if (elems && elems.length > 0) {
                    broadcastTeacherSnapshot(elems, true);
                }
            } else if (currentRole === 'STUDENT') {
                scheduleThumbnailExport();
            }
        };

        sendPresence();
        const interval = setInterval(sendPresence, 12000);
        return () => clearInterval(interval);
    }, [readyState, broadcastTeacherSnapshot, scheduleThumbnailExport]);

    // Handle WebSocket Messages
    // NOTE: excalidrawAPI is intentionally accessed via ref so this effect
    // does NOT re-register every time the API object is replaced by Excalidraw.
    useEffect(() => {
        if (!lastMessage) return;
        try {
            const data = JSON.parse(lastMessage.data);
            const api = excalidrawAPIRef.current;
            
            if (data.type === 'send_command' || data.type === 'command') {
                const action = data.action || data.data?.action;
                const payload = data.data || data;

                if (action === 'presence') {
                    const pRole = (payload.role || '').toUpperCase();
                    const isStudent = pRole === 'STUDENT';
                    const isTutor = pRole === 'TUTOR' || pRole === 'ADMIN';
                    const myRole = (roleRef.current || 'STUDENT').toUpperCase();

                    if (isStudent && (myRole === 'TUTOR' || myRole === 'ADMIN')) {
                        const studentId = payload.clientId || payload.name || 'Student';
                        setStudentThumbnails(prev => {
                            const existing = prev[studentId];
                            return {
                                ...prev,
                                [studentId]: {
                                    name: payload.name || existing?.name || 'Student',
                                    updatedAt: Date.now(),
                                    snapshot: existing?.snapshot || [],
                                    svg: existing?.svg || null,
                                    isEmpty: existing ? existing.isEmpty : true,
                                    connected: true
                                }
                            };
                        });
                        const api = excalidrawAPIRef.current;
                        const elems = latestElementsRef.current || (api ? api.getSceneElements() : null);
                        if (elems && elems.length > 0) {
                            broadcastTeacherSnapshot(elems, true, true);
                        }
                    } else if (isTutor && myRole === 'STUDENT') {
                        scheduleThumbnailExport(true);
                    }
                } else if (action === 'request_student_boards') {
                    if (roleRef.current === 'STUDENT') {
                        scheduleThumbnailExport(true);
                    }
                } else if (action === 'push_board' && roleRef.current === 'STUDENT' && api) {
                    const myClientId = clientIdRef.current || userNameRef.current;
                    if (!payload.targetId || payload.targetId === myClientId || payload.targetId === userNameRef.current) {
                        if (payload.files && Object.keys(payload.files).length > 0) {
                            try { api.addFiles(Object.values(payload.files)); } catch (_e) {}
                        }
                        isApplyingRemoteUpdateRef.current = true;
                        try {
                            api.updateScene({ elements: payload.snapshot || [] });
                        } finally {
                            setTimeout(() => { isApplyingRemoteUpdateRef.current = false; }, 60);
                        }
                    }
                } else if (action === 'clear_boards' && roleRef.current === 'STUDENT' && api) {
                    api.updateScene({ elements: [] });
                } else if (action === 'lock_room') {
                     
                    setIsLocked(payload.locked);
                } else if (action === 'slow_mode') {
                    setIsSlowMode(payload.enabled);
                } else if (action === 'reaction' && roleRef.current === 'STUDENT') {
                    if (!payload.targetId || payload.targetId === userNameRef.current) {
                        setStudentReaction(payload.emoji);
                        setTimeout(() => setStudentReaction(null), 3000);
                    }
                } else if (action === 'assign_exam') {
                    setExamTimer(payload.duration * 60);
                    setIsExamActive(true);
                    if (roleRef.current === 'STUDENT' && api) {
                        if (payload.files && Object.keys(payload.files).length > 0) {
                            try { api.addFiles(Object.values(payload.files)); } catch (_e) {}
                        }
                        api.updateScene({ elements: payload.snapshot });
                        toast.warning(`Exam started! You have ${payload.duration} minutes.`);
                    } else if (roleRef.current === 'TUTOR' || roleRef.current === 'ADMIN') {
                        setActiveTab('my_class');
                    }
                } else if (action === 'teacher_imported_file' && roleRef.current === 'STUDENT') {
                    setHasUnseenTeacherUpdates(true);
                    toast.info(`Teacher updated Teacher's Board! Click "Teacher's Board" tab to view.`, { duration: 6000 });
                } else if (action === 'quran_live_sync') {
                    if (payload.quran) {
                        setSyncedQuranState(payload.quran);
                        if (payload.quran.isOpen !== undefined && roleRef.current === 'STUDENT') {
                            setShowQuranMushaf(Boolean(payload.quran.isOpen));
                        }
                    }
                }
            }
            
            if (data.type === 'send_draw' || data.type === 'draw') {
                const payload = data.data || data;
                if (payload.is_thumbnail && (roleRef.current === 'TUTOR' || roleRef.current === 'ADMIN')) {
                    const studentId = payload.clientId || payload.name || 'Student';
                    setStudentThumbnails(prev => ({
                        ...prev,
                        [studentId]: {
                            svg: payload.svg,
                            name: payload.name || prev[studentId]?.name || 'Student',
                            updatedAt: Date.now(),
                            snapshot: payload.snapshot || [],
                            files: { ...(prev[studentId]?.files || {}), ...(payload.files || {}) },
                            isEmpty: payload.isEmpty || (!payload.snapshot || payload.snapshot.length === 0),
                            connected: true
                        }
                    }));

                    if (activeTabRef.current === 'student_view' && activeStudentIdRef.current === studentId && api) {
                        if (payload.files && Object.keys(payload.files).length > 0) {
                            try { api.addFiles(Object.values(payload.files)); } catch (_e) {}
                        }
                        // Do not overwrite tutor's active coaching strokes with a stale student thumbnail
                        if (payload.snapshot && Date.now() - tutorCoachingLastDrawnRef.current >= 2500) {
                            const localEls = api.getSceneElements ? api.getSceneElements() : [];
                            const merged = mergeBoardElements(localEls, payload.snapshot);
                            isApplyingRemoteUpdateRef.current = true;
                            try {
                                api.updateScene({ elements: merged });
                            } finally {
                                setTimeout(() => { isApplyingRemoteUpdateRef.current = false; }, 60);
                            }
                        }
                    }
                }
                
                if (payload.is_teacher_delta && roleRef.current === 'STUDENT') {
                    if (payload.files && Object.keys(payload.files).length > 0) {
                        accumulatedTeacherFilesRef.current = {
                            ...accumulatedTeacherFilesRef.current,
                            ...payload.files
                        };
                        if (teacherViewAPIRef.current) {
                            try { teacherViewAPIRef.current.addFiles(Object.values(payload.files)); } catch (_e) { /* no-op */ }
                        }
                    }
                    const nextIdx = typeof payload.activePageIdx === 'number' ? payload.activePageIdx : teacherPageIdxRef.current;
                    const currentPages = teacherPagesRef.current || [{ id: 'page-1', name: 'Page 1', elements: [] }];
                    const existingPage = currentPages[nextIdx] || { id: `page-${nextIdx + 1}`, name: `Page ${nextIdx + 1}`, elements: [] };
                    const deletedSet = new Set(payload.deletedIds || []);
                    const baseEls = (existingPage.elements || []).filter(el => el && !deletedSet.has(el.id));
                    const mergedEls = mergeBoardElements(baseEls, payload.delta || []);

                    const updatedPages = [...currentPages];
                    while (updatedPages.length <= nextIdx) {
                        const i = updatedPages.length;
                        updatedPages.push({ id: `page-${i + 1}`, name: `Page ${i + 1}`, elements: [] });
                    }
                    updatedPages[nextIdx] = { ...updatedPages[nextIdx], elements: mergedEls };
                    teacherPagesRef.current = updatedPages;
                    setTeacherPages(updatedPages);

                    if (teacherPageIdxRef.current !== nextIdx) {
                        teacherPageIdxRef.current = nextIdx;
                        setTeacherPageIdx(nextIdx);
                    }
                    setTeacherBoardSnapshot(mergedEls);
                    if (teacherViewAPIRef.current) {
                        try { teacherViewAPIRef.current.updateScene({ elements: mergedEls }); } catch (_e) { /* no-op */ }
                    }
                    setHasUnseenTeacherUpdates(true);
                }

                if (payload.is_teacher_snapshot && roleRef.current === 'STUDENT') {
                    if (payload.files && Object.keys(payload.files).length > 0) {
                        accumulatedTeacherFilesRef.current = {
                            ...accumulatedTeacherFilesRef.current,
                            ...payload.files
                        };
                        if (teacherViewAPIRef.current) {
                            try { teacherViewAPIRef.current.addFiles(Object.values(payload.files)); } catch (_e) { /* no-op */ }
                        }
                    }
                    if (Array.isArray(payload.pages) && payload.pages.length > 0) {
                        setTeacherPages(payload.pages);
                        const nextIdx = typeof payload.activePageIdx === 'number'
                            ? Math.min(payload.activePageIdx, payload.pages.length - 1)
                            : 0;
                        teacherPageIdxRef.current = nextIdx;
                        setTeacherPageIdx(nextIdx);
                        const activeElements = payload.pages[nextIdx]?.elements || payload.snapshot || [];
                        setTeacherBoardSnapshot(activeElements);
                        if (teacherViewAPIRef.current) {
                            try { teacherViewAPIRef.current.updateScene({ elements: activeElements }); } catch (_e) {}
                        }
                    } else {
                        setTeacherBoardSnapshot(payload.snapshot);
                        if (teacherViewAPIRef.current && payload.snapshot) {
                            try { teacherViewAPIRef.current.updateScene({ elements: payload.snapshot }); } catch (_e) {}
                        }
                    }
                    setHasUnseenTeacherUpdates(true);
                }
            }
        } catch (e) { console.error("WS Message Error:", e); }
    // Only lastMessage triggers re-run; role/api read from refs to avoid re-subscribing
    }, [lastMessage, toast]);

    const handleBoardChange = useCallback((elements) => {
        if (isApplyingRemoteUpdateRef.current) return;
        const api = excalidrawAPIRef.current;
        if (!api || readyStateRef.current !== ReadyState.OPEN) return;

        // Fast-path exit: Excalidraw fires onChange on pointer move, hover, pan, and zoom.
        // Skip all work if no element actually changed.
        let sumVer = 0;
        for (let i = 0; i < elements.length; i++) {
            const el = elements[i];
            sumVer += (el.version || 0) + (el.versionNonce || 0);
        }
        const sig = `${elements.length}:${sumVer}`;
        if (sig === lastObservedSigRef.current) return;
        lastObservedSigRef.current = sig;

        latestElementsRef.current = elements;
        const now = Date.now();
        // 90 ms delta throttle gives near-instant live writing without network/render lag
        // 5 000 ms in student slow-mode
        const throttleMs = (roleRef.current === 'STUDENT' && isSlowModeRef.current) ? 5000 : 90;
        const elapsed = now - lastSyncTime.current;

        if ((roleRef.current === 'TUTOR' || roleRef.current === 'ADMIN') && activeTabRef.current === 'my_board') {
            if (elapsed >= throttleMs) {
                if (syncTrailingTimerRef.current) {
                    clearTimeout(syncTrailingTimerRef.current);
                    syncTrailingTimerRef.current = null;
                }
                broadcastTeacherSnapshot(elements);
            } else {
                // Trailing-edge guarantee: schedule send for remainder of throttle window
                // so the final stroke made inside the cooldown window is ALWAYS sent!
                if (!syncTrailingTimerRef.current) {
                    const delay = Math.max(throttleMs - elapsed, 50);
                    syncTrailingTimerRef.current = setTimeout(() => {
                        if (activeTabRef.current === 'my_board') {
                            broadcastTeacherSnapshot(latestElementsRef.current);
                        }
                        syncTrailingTimerRef.current = null;
                    }, delay);
                }
            }
        } else if ((roleRef.current === 'TUTOR' || roleRef.current === 'ADMIN') && activeTabRef.current === 'student_view' && activeStudentIdRef.current) {
            // Tutor is coaching a student's board: preserve tutor's strokes and push them to that student
            tutorCoachingLastDrawnRef.current = now;
            const targetId = activeStudentIdRef.current;
            if (coachingPushTimerRef.current) clearTimeout(coachingPushTimerRef.current);
            coachingPushTimerRef.current = setTimeout(() => {
                if (activeTabRef.current !== 'student_view' || activeStudentIdRef.current !== targetId) return;
                const currentEls = latestElementsRef.current || [];
                const files = api.getFiles ? api.getFiles() : {};
                setStudentThumbnails(prev => prev[targetId] ? {
                    ...prev,
                    [targetId]: { ...prev[targetId], snapshot: currentEls, files, updatedAt: Date.now() }
                } : prev);
                sendMessageRef.current?.(JSON.stringify({
                    type: 'command',
                    action: 'push_board',
                    targetId,
                    snapshot: currentEls,
                    files
                }));
            }, 300);
        } else if (roleRef.current === 'STUDENT') {
            // Store elements and kick off the debounced thumbnail export
            pendingElementsRef.current = elements;
            scheduleThumbnailExport();
        }
    }, [broadcastTeacherSnapshot, scheduleThumbnailExport]);

    const handleClearOwnBoard = useCallback(async () => {
        if (await confirm('Clear your entire board?', { confirmLabel: 'Clear', danger: true })) {
            excalidrawAPIRef.current?.updateScene({ elements: [] });
            toast.info('Board cleared');
        }
    }, [confirm, toast]);

    const handleClearAllBoards = useCallback(async () => {
        if (await confirm('Clear all students boards?', { confirmLabel: 'Clear All', danger: true })) {
            sendMessageRef.current?.(JSON.stringify({ type: 'command', action: 'clear_boards' }));
            toast.success('Cleared all student boards');
        }
    }, [confirm, toast]);

    const handleToggleLock = useCallback(() => {
        setIsLocked(prev => {
            const next = !prev;
            sendMessageRef.current?.(JSON.stringify({ type: 'command', action: 'lock_room', locked: next }));
            return next;
        });
    }, []);

    const handleToggleSlowMode = useCallback(() => {
        setIsSlowMode(prev => {
            const next = !prev;
            sendMessageRef.current?.(JSON.stringify({ type: 'command', action: 'slow_mode', enabled: next }));
            return next;
        });
    }, []);

    const handleToggleQuranMushaf = useCallback((open) => {
        setShowQuranMushaf(open);
        if (role === 'TUTOR' || role === 'ADMIN') {
            sendMessageRef.current?.(JSON.stringify({
                type: 'command',
                action: 'quran_live_sync',
                quran: { isOpen: open }
            }));
        }
    }, [role]);

    // Auto-select Pen tool for tutors on mount — use ref so no extra render dep
    useEffect(() => {
        if (!excalidrawAPIRef.current) return;
        if (role !== 'TUTOR' && role !== 'ADMIN') return;
        const t = setTimeout(() => {
            excalidrawAPIRef.current?.updateScene({
                appState: { currentItemStrokeWidth: penSize, currentItemRoughness: 0 }
            });
            excalidrawAPIRef.current?.setActiveTool({ type: 'freedraw' });
            setActiveTool('freedraw');
        }, 400);
        return () => clearTimeout(t);
    }, [role, penSize]);

    // Apply pen size & color changes to Excalidraw stroke settings
    useEffect(() => {
        if (!excalidrawAPIRef.current) return;
        excalidrawAPIRef.current.updateScene({
            appState: {
                currentItemStrokeWidth: penSize,
                currentItemStrokeColor: penColor
            }
        });
    }, [penSize, penColor]);


    const handlePush = (mode) => {
        if (excalidrawAPI) {
            const elements = excalidrawAPI.getSceneElements();
            const files = excalidrawAPI.getFiles ? excalidrawAPI.getFiles() : {};
            sendMessage(JSON.stringify({ type: 'command', action: 'push_board', snapshot: elements, files, mode: mode }));
            toast.success('Pushed to all students!');
        }
    };

    const handleDownload = async () => {
        if (!excalidrawAPI) return;
        const elements = excalidrawAPI.getSceneElements();
        if (elements.length === 0) { toast.warning('Board is empty!'); return; }
        
        const svgElement = await exportToSvg({
            elements,
            appState: excalidrawAPI.getAppState(),
            files: excalidrawAPI.getFiles()
        });
        
        const blob = new Blob([svgElement.outerHTML], { type: 'image/svg+xml' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `whiteboard_${Date.now()}.svg`;
        link.click();
    };

    const handleJoinStudent = (id) => {
        const studentData = studentThumbnails[id];
        if (!studentData) return;
        // Preserve the Tutor's own board before switching to coach a student
        if (activeTabRef.current === 'my_board' && excalidrawAPIRef.current) {
            tutorOwnBoardRef.current = excalidrawAPIRef.current.getSceneElements();
            saveCurrentPageElements();
        }
        activeStudentIdRef.current = id;
        setActiveStudentId(id);
        activeTabRef.current = 'student_view';
        setActiveTab('student_view');
        if (excalidrawAPI) {
            if (studentData.files && Object.keys(studentData.files).length > 0) {
                try { excalidrawAPI.addFiles(Object.values(studentData.files)); } catch (_e) {}
            }
            excalidrawAPI.updateScene({ elements: studentData.snapshot || [] });
        }
    };

    const handleReturnToTeacherBoard = () => {
        activeStudentIdRef.current = null;
        setActiveStudentId(null);
        activeTabRef.current = 'my_board';
        setActiveTab('my_board');
        if (excalidrawAPIRef.current) {
            const savedElements = tutorOwnBoardRef.current
                ?? pagesRef.current[currentPageIdxRef.current]?.elements
                ?? [];
            excalidrawAPIRef.current.updateScene({ elements: savedElements });
        }
    };

    const handleOpenStudentsTab = () => {
        if (activeTabRef.current === 'my_board' && excalidrawAPIRef.current) {
            tutorOwnBoardRef.current = excalidrawAPIRef.current.getSceneElements();
            saveCurrentPageElements();
        }
        activeStudentIdRef.current = null;
        setActiveStudentId(null);
        activeTabRef.current = 'my_class';
        setActiveTab('my_class');
    };

    const sendReaction = (clientId, emoji) => {
        sendMessage(JSON.stringify({ type: 'command', action: 'reaction', targetId: clientId, emoji }));
    };

    if (role === 'STUDENT' && isLocked) {
        return (
            <div className="w-full h-full flex flex-col items-center justify-center bg-[#0f172a] text-white">
                <div className="text-8xl mb-6 drop-shadow-2xl">🔒</div>
                <h2 className="text-3xl font-bold mb-2 uppercase tracking-tighter">Classroom Locked</h2>
                <p className="text-slate-500 font-semibold uppercase tracking-wide text-[11px]">The teacher has paused interaction.</p>
            </div>
        );
    }

    return (
        <div className="w-full h-full flex flex-col bg-[#0f172a] overflow-hidden relative font-sans">
            <style>{`
                /* Dock toolbar vertically on the FAR LEFT edge */
                /* Completely hide Excalidraw default toolbar (Selection, Rectangle, Diamond, etc.) */
                .excalidraw .App-toolbar,
                .excalidraw .App-toolbar-container,
                .excalidraw .shapes-section,
                .excalidraw .layer-ui__wrapper__top-center,
                .excalidraw .App-toolbar__extra-tools-dropdown,
                .App-toolbar,
                .shapes-section,
                .App-toolbar-container {
                    display: none !important;
                }

                /* Hide Undo & Redo buttons completely */
                .excalidraw .undo-redo-buttons,
                .excalidraw .undo-button-container,
                .excalidraw .redo-button-container,
                .excalidraw [data-testid="undo-button"],
                .excalidraw [data-testid="redo-button"],
                .excalidraw button[aria-label*="Undo" i],
                .excalidraw button[aria-label*="Redo" i],
                .excalidraw button[title*="Undo" i],
                .excalidraw button[title*="Redo" i],
                .excalidraw [aria-keyshortcuts="Ctrl+Z"],
                .excalidraw [aria-keyshortcuts="Ctrl+Y"],
                .excalidraw [aria-keyshortcuts="Cmd+Z"],
                .excalidraw [aria-keyshortcuts="Cmd+Y"],
                .excalidraw .ToolIcon:has([title*="Undo" i]),
                .excalidraw .ToolIcon:has([title*="Redo" i]) {
                    display: none !important;
                }

                /* Hide Hint text */
                .excalidraw .HintViewer {
                    display: none !important;
                }

                /* Hide hamburger menu, library button, help button, zoom buttons, bottom bar, and built-in left color/properties panel */
                .excalidraw .dropdown-menu-button.main-menu-trigger,
                .excalidraw .main-menu-trigger,
                .excalidraw .layer-ui__wrapper__top-left,
                .excalidraw .App-menu_left,
                .excalidraw .App-menu__left,
                .excalidraw .layer-ui__wrapper__top-right,
                .excalidraw .sidebar-trigger__label-element,
                .excalidraw .layer-ui__wrapper__footer-left,
                .excalidraw .zoom-actions,
                .excalidraw .layer-ui__wrapper__footer-right,
                .excalidraw .help-icon,
                .excalidraw .App-bottom-bar,
                .excalidraw .layer-ui__wrapper__footer-center,
                .excalidraw footer.App-toolbar {
                    display: none !important;
                }

                /* Dropdown menu for more tools opens to the right of the vertical toolbar */
                .excalidraw .App-toolbar__extra-tools-dropdown {
                    left: 52px !important;
                    top: auto !important;
                }
            `}</style>
            
            {studentReaction && (
                <div className="absolute inset-0 pointer-events-none z-[9999] flex items-center justify-center">
                    <div className="text-9xl animate-bounce drop-shadow-2xl">{studentReaction}</div>
                </div>
            )}

            {/* ── Top Header: Board Switcher & Quick Controls ────────────────── */}
            <header className="flex-shrink-0 h-11 md:h-12 bg-slate-900 border-b border-slate-800 flex items-center justify-between px-2 sm:px-4 z-30 gap-2 select-none">
                
                {/* Left: Board Switch Tabs */}
                <div className="flex items-center gap-1.5 flex-shrink-0">
                    {role === 'STUDENT' ? (
                        <div className="flex bg-slate-800/90 p-0.5 rounded-xl border border-slate-700/80">
                            <button
                                onClick={() => setActiveTab('my_board')}
                                className={`px-2.5 sm:px-3.5 py-1 rounded-lg text-[10px] sm:text-xs font-bold uppercase tracking-wider transition-all ${
                                    activeTab === 'my_board' ? 'bg-white text-slate-900 shadow-md' : 'text-slate-400 hover:text-white'
                                }`}
                            >
                                ✏️ My Board
                            </button>
                            <button
                                onClick={() => { setActiveTab('teacher_board'); setHasUnseenTeacherUpdates(false); }}
                                className={`px-2.5 sm:px-3.5 py-1 rounded-lg text-[10px] sm:text-xs font-bold uppercase tracking-wider transition-all relative ${
                                    activeTab === 'teacher_board' ? 'bg-white text-slate-900 shadow-md' : 'text-slate-400 hover:text-white'
                                }`}
                            >
                                <span>👨‍🏫 Teacher Board</span>
                                {hasUnseenTeacherUpdates && activeTab !== 'teacher_board' && (
                                    <span className="w-2 h-2 rounded-full bg-emerald-400 absolute top-1 right-1 animate-ping" />
                                )}
                            </button>
                        </div>
                    ) : (
                        <div className="flex bg-slate-800/90 p-0.5 rounded-xl border border-slate-700/80">
                            <button
                                onClick={handleReturnToTeacherBoard}
                                className={`px-2.5 sm:px-3.5 py-1 rounded-lg text-[10px] sm:text-xs font-bold uppercase tracking-wider transition-all ${
                                    activeTab === 'my_board' ? 'bg-white text-slate-900 shadow-md' : 'text-slate-400 hover:text-white'
                                }`}
                            >
                                👨‍🏫 Teacher Board
                            </button>
                            <button
                                onClick={handleOpenStudentsTab}
                                className={`relative px-2.5 sm:px-3.5 py-1 rounded-lg text-[10px] sm:text-xs font-bold uppercase tracking-wider transition-all ${
                                    activeTab === 'my_class' ? 'bg-white text-slate-900 shadow-md' : 'text-slate-400 hover:text-white'
                                }`}
                            >
                                👥 Students
                                {Object.keys(studentThumbnails).length > 0 && (
                                    <span className="ml-1.5 px-1.5 py-0.2 bg-emerald-500 text-white rounded-full text-[9px] font-bold">
                                        {Object.keys(studentThumbnails).length}
                                    </span>
                                )}
                            </button>
                        </div>
                    )}

                    {activeTab === 'student_view' && (
                        <div className="flex items-center gap-1.5 px-2.5 py-1 bg-emerald-500/20 text-emerald-300 rounded-lg border border-emerald-500/40 text-[11px] font-bold">
                            <span>👁️ Coaching: {activeStudentId ? studentThumbnails[activeStudentId]?.name : 'Student'}</span>
                            <button 
                                onClick={handleOpenStudentsTab}
                                className="hover:text-white font-bold ml-1 text-xs"
                                title="Return to student list"
                            >
                                ✕
                            </button>
                        </div>
                    )}
                </div>

                {/* Center: Exam countdown / Board state indicator */}
                <div className="flex items-center gap-2">
                    {isExamActive && (
                        <div className="flex items-center gap-1.5 bg-rose-600 text-white px-3 py-1 rounded-full text-xs font-bold shadow-md border border-rose-400 animate-pulse">
                            <span>⏱️ Exam:</span>
                            <span>{Math.floor(examTimer / 60).toString().padStart(2, '0')}:{(examTimer % 60).toString().padStart(2, '0')}</span>
                        </div>
                    )}

                    {activeTab === 'teacher_board' && role === 'STUDENT' && (
                        <div className="text-[11px] text-emerald-400 font-bold bg-emerald-500/10 border border-emerald-500/20 px-3 py-1 rounded-lg hidden sm:block">
                            👨‍🏫 Teacher's Live Board (Live Synchronized)
                        </div>
                    )}
                </div>

                {/* Right: Tutor Controls & Connection Status */}
                <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
                    {isTutorOrAdmin && activeTab === 'my_board' && (
                        <>
                            <button
                                onClick={handleToggleLock}
                                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] sm:text-xs font-bold transition-all border ${
                                    isLocked 
                                        ? 'bg-amber-600 text-white border-amber-500' 
                                        : 'bg-slate-800 text-slate-300 hover:text-white border-slate-700'
                                }`}
                                title="Lock or unlock student drawing"
                            >
                                <span>{isLocked ? '🔓' : '🔒'}</span>
                                <span className="hidden md:inline">{isLocked ? 'Unlock' : 'Lock'}</span>
                            </button>

                            <button
                                onClick={handleToggleSlowMode}
                                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] sm:text-xs font-bold transition-all border ${
                                    isSlowMode 
                                        ? 'bg-indigo-600 text-white border-indigo-500' 
                                        : 'bg-slate-800 text-slate-300 hover:text-white border-slate-700'
                                }`}
                                title="Toggle slow sync mode for students"
                            >
                                <span>⏱️</span>
                                <span className="hidden lg:inline">{isSlowMode ? 'Slow: ON' : 'Slow'}</span>
                            </button>
                        </>
                    )}

                    <button
                        onClick={handleDownload}
                        className="p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white rounded-lg text-xs transition-all"
                        title="Download Whiteboard (SVG)"
                    >
                        💾
                    </button>

                    {/* Sync Status Indicator */}
                    <div className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-400 px-2 py-1 bg-slate-800/70 rounded-lg border border-slate-700/60">
                        <span className={`w-2 h-2 rounded-full ${readyState === ReadyState.OPEN ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
                        <span className="hidden sm:inline">{readyState === ReadyState.OPEN ? 'Live' : 'Connecting'}</span>
                    </div>
                </div>
            </header>

            {/* Quran Mushaf Modal */}
            {showQuranMushaf && (
                <div className="fixed inset-0 z-[6000] flex items-center justify-center p-2 sm:p-4 bg-black/60 backdrop-blur-md animate-in fade-in duration-200">
                    <div className="relative w-full max-w-5xl max-h-[92vh] overflow-y-auto bg-transparent rounded-3xl shadow-2xl custom-scrollbar">
                        <QuranMushaf 
                            onClose={() => handleToggleQuranMushaf(false)}
                            isTutor={role === 'TUTOR' || role === 'ADMIN'}
                            syncedState={syncedQuranState}
                            onSyncState={(state) => {
                                sendMessageRef.current?.(JSON.stringify({
                                    type: 'command',
                                    action: 'quran_live_sync',
                                    quran: state
                                }));
                            }}
                        />
                    </div>
                </div>
            )}

            {/* Scientific Calculator Popup */}
            {showCalculator && (
                <ScientificCalculator onClose={() => setShowCalculator(false)} />
            )}

            {/* ── Floating Screen Share Stage ── */}
            {/* Shows EITHER the local screen preview (teacher sharing) OR the remote screen (students watching) */}
            {!isScreenStageClosed && (activeScreenSharer || isLocalSharing) && (
                <FloatingScreenStage
                    isLocalSharing={isLocalSharing}
                    localStream={screenShareState?.localScreenStream}
                    remoteSharer={activeScreenSharer}
                    onClose={() => setIsScreenStageClosed(true)}
                    onStopShare={isLocalSharing ? onToggleScreenShare : null}
                />
            )}

            {/* ── Main Workspace: Full Canvas for Maximum Writing Space ─ */}
            <div className="flex-1 flex relative overflow-hidden">

                {/* Main Drawing Area - Clean Full Canvas */}
                <div className={`flex-1 relative hidayah-whiteboard ${(activeTab === 'my_board' || activeTab === 'student_view') ? 'block' : 'hidden'}`}>
                    
                    {/* ── Left-Hand Vertical Side Toolbar: Pages, Quran, Media, Exams, Calculator, Hand & Tools ── */}
                    <div className="absolute left-2.5 top-3 z-40 flex flex-col items-center select-none">
                        {/* Main Tools Column */}
                        <div className={`flex flex-col items-center gap-1.5 p-1.5 bg-slate-900/95 backdrop-blur-xl border border-slate-700/80 rounded-2xl shadow-2xl transition-all duration-300 ${
                            isLeftToolbarOpen ? 'opacity-100 scale-100 pointer-events-auto' : 'opacity-0 scale-95 pointer-events-none hidden'
                        }`}>
                            {/* 1. Pages Button & Flyout */}
                            <div className="relative">
                                <button
                                    onClick={() => setShowPagesMenu(prev => !prev)}
                                    className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex flex-col items-center justify-center transition-all ${
                                        showPagesMenu ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30 ring-2 ring-emerald-400' : 'bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white'
                                    }`}
                                    title={`Pages (Current: ${currentPageIdx + 1}/${pages.length})`}
                                >
                                    <span className="text-sm">📄</span>
                                    <span className="text-[8px] font-bold tracking-tighter leading-none mt-0.5 text-emerald-400">
                                        P{currentPageIdx + 1}/{pages.length}
                                    </span>
                                </button>

                                {/* Pages Flyout Popover */}
                                {showPagesMenu && (
                                    <div className="absolute left-12 top-0 bg-slate-900/95 backdrop-blur-xl border border-slate-700 rounded-2xl p-3 shadow-2xl z-50 w-56 flex flex-col gap-2.5 animate-in slide-in-from-left-2">
                                        <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                                            <div className="flex items-center gap-1.5">
                                                <span className="text-sm">📄</span>
                                                <span className="text-xs font-bold text-white uppercase tracking-wider">Class Pages ({pages.length})</span>
                                            </div>
                                            <button onClick={() => setShowPagesMenu(false)} className="text-slate-400 hover:text-white text-xs font-bold px-1">✕</button>
                                        </div>

                                        {/* Prev / Next controls */}
                                        <div className="flex items-center justify-between gap-1 bg-slate-800/80 p-1 rounded-xl border border-slate-700/60">
                                            <button
                                                onClick={handlePrevPage}
                                                disabled={currentPageIdx === 0}
                                                className="flex-1 py-1 px-2 rounded-lg text-xs font-bold text-slate-300 hover:text-white hover:bg-slate-700 disabled:opacity-30 disabled:hover:bg-transparent transition-all"
                                                title="Previous Page"
                                            >
                                                ◀ Prev
                                            </button>
                                            <span className="text-xs font-bold text-emerald-400 px-1">
                                                {currentPageIdx + 1} / {pages.length}
                                            </span>
                                            <button
                                                onClick={handleNextPage}
                                                disabled={currentPageIdx >= pages.length - 1}
                                                className="flex-1 py-1 px-2 rounded-lg text-xs font-bold text-slate-300 hover:text-white hover:bg-slate-700 disabled:opacity-30 disabled:hover:bg-transparent transition-all"
                                                title="Next Page"
                                            >
                                                Next ▶
                                            </button>
                                        </div>

                                        {/* Add New Page Button */}
                                        <button
                                            onClick={() => {
                                                handleAddPage();
                                                setShowPagesMenu(false);
                                            }}
                                            className="w-full py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-md shadow-emerald-600/20 transition-all active:scale-95"
                                        >
                                            <span className="text-sm font-bold">+</span>
                                            <span>Add New Page</span>
                                        </button>

                                        {/* Page list */}
                                        <div className="max-h-36 overflow-y-auto space-y-1 custom-scrollbar pr-1">
                                            {pages.map((p, idx) => (
                                                <button
                                                    key={p.id}
                                                    onClick={() => {
                                                        goToPage(idx);
                                                        setShowPagesMenu(false);
                                                    }}
                                                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                                                        currentPageIdx === idx
                                                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                                            : 'text-slate-400 hover:text-white hover:bg-slate-800'
                                                    }`}
                                                >
                                                    <span>{p.name || `Page ${idx + 1}`}</span>
                                                    {currentPageIdx === idx && <span className="text-[10px] text-emerald-400 font-bold">Active</span>}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* 2. Quran Mushaf */}
                            <button
                                onClick={() => handleToggleQuranMushaf(true)}
                                className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex flex-col items-center justify-center bg-amber-600/20 hover:bg-amber-600 text-amber-300 hover:text-white border border-amber-500/30 transition-all shadow-sm"
                                title="Open Quran Mushaf (Insert Ayah)"
                            >
                                <span className="text-base">📖</span>
                                <span className="text-[7px] font-bold uppercase tracking-tight mt-0.5">Quran</span>
                            </button>

                            {/* 3. Eraser Tool */}
                            <button
                                onClick={handleActivateEraser}
                                className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex flex-col items-center justify-center transition-all ${
                                    activeTool === 'eraser' 
                                        ? 'bg-amber-600 text-white shadow-lg shadow-amber-600/30 ring-2 ring-amber-400' 
                                        : 'bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white'
                                }`}
                                title="Eraser Tool"
                            >
                                <span className="text-base">🧽</span>
                                <span className="text-[7px] font-bold uppercase tracking-tight mt-0.5">Eraser</span>
                            </button>

                            {/* 4. My Exam / Exam */}
                            <button
                                onClick={() => setShowExamPanel(prev => !prev)}
                                className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex flex-col items-center justify-center transition-all ${
                                    showExamPanel 
                                        ? 'bg-rose-600 text-white shadow-lg shadow-rose-600/30 ring-2 ring-rose-400' 
                                        : 'bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white'
                                }`}
                                title={isTutorOrAdmin ? 'Assign Exam Paper' : 'My Exam Paper'}
                            >
                                <span className="text-base">📝</span>
                                <span className="text-[7px] font-bold uppercase tracking-tight mt-0.5">
                                    {isTutorOrAdmin ? 'Exam' : 'MyExam'}
                                </span>
                            </button>

                            {/* 5. Scientific Calculator */}
                            <button
                                onClick={() => setShowCalculator(prev => !prev)}
                                className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex flex-col items-center justify-center transition-all ${
                                    showCalculator 
                                        ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30 ring-2 ring-indigo-400' 
                                        : 'bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white'
                                }`}
                                title="Scientific Calculator"
                            >
                                <span className="text-base">🧮</span>
                                <span className="text-[7px] font-bold uppercase tracking-tight mt-0.5">Calc</span>
                            </button>

                            <div className="w-6 h-px bg-slate-700/80 my-0.5" />

                            {/* 6. Pen Tool (Free Draw) */}
                            <button
                                onClick={handleActivatePen}
                                className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex flex-col items-center justify-center transition-all ${
                                    activeTool === 'freedraw' 
                                        ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30 ring-2 ring-emerald-400' 
                                        : 'bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white'
                                }`}
                                title="Pen Tool (Draw)"
                            >
                                <span className="text-base">✏️</span>
                                <span className="text-[7px] font-bold uppercase tracking-tight mt-0.5">Pen</span>
                            </button>

                            {/* 6b. Choose Color Button (auto-closes on select) */}
                            <div className="relative">
                                <button
                                    onClick={() => {
                                        setShowColorMenu(prev => !prev);
                                        setShowPenSizeMenu(false);
                                        setShowTextMenu(false);
                                    }}
                                    className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex flex-col items-center justify-center transition-all ${
                                        showColorMenu
                                            ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30 ring-2 ring-indigo-400'
                                            : 'bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white'
                                    }`}
                                    title="Choose Pen & Text Color"
                                >
                                    <span
                                        className="w-4 h-4 rounded-full border-2 border-white shadow-sm"
                                        style={{ backgroundColor: penColor }}
                                    />
                                    <span className="text-[7px] font-bold uppercase tracking-tight mt-0.5">Color</span>
                                </button>

                                {showColorMenu && (
                                    <div className="absolute left-12 top-0 bg-slate-900/95 backdrop-blur-xl border border-slate-700 rounded-2xl p-2.5 shadow-2xl z-50 w-44 animate-in slide-in-from-left-2">
                                        <div className="flex items-center justify-between border-b border-slate-800 pb-1.5 mb-2">
                                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Choose Color</span>
                                            <button onClick={() => setShowColorMenu(false)} className="text-slate-400 hover:text-white text-xs">✕</button>
                                        </div>
                                        <div className="grid grid-cols-3 gap-2">
                                            {[
                                                { hex: '#1e293b', name: 'Black' },
                                                { hex: '#2563eb', name: 'Blue' },
                                                { hex: '#dc2626', name: 'Red' },
                                                { hex: '#16a34a', name: 'Green' },
                                                { hex: '#9333ea', name: 'Purple' },
                                                { hex: '#ea580c', name: 'Orange' },
                                                { hex: '#db2777', name: 'Pink' },
                                                { hex: '#0d9488', name: 'Teal' },
                                                { hex: '#ca8a04', name: 'Gold' },
                                            ].map(c => (
                                                <button
                                                    key={c.hex}
                                                    onClick={() => {
                                                        setPenColor(c.hex);
                                                        setShowColorMenu(false);
                                                    }}
                                                    className={`h-8 rounded-lg border-2 transition-all flex items-center justify-center ${
                                                        penColor === c.hex ? 'border-white scale-105 shadow-md' : 'border-slate-700 hover:border-slate-400'
                                                    }`}
                                                    style={{ backgroundColor: c.hex }}
                                                    title={c.name}
                                                >
                                                    {penColor === c.hex && <span className="text-white text-xs font-bold">✓</span>}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* 6c. Add Text Button */}
                            <div className="relative">
                                <button
                                    onClick={() => {
                                        setShowTextMenu(prev => !prev);
                                        setShowColorMenu(false);
                                        setShowPenSizeMenu(false);
                                    }}
                                    className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex flex-col items-center justify-center transition-all ${
                                        showTextMenu || activeTool === 'text'
                                            ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30 ring-2 ring-emerald-400'
                                            : 'bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white'
                                    }`}
                                    title="Add Text to Whiteboard"
                                >
                                    <span className="text-sm font-black">T</span>
                                    <span className="text-[7px] font-bold uppercase tracking-tight mt-0.5">Text</span>
                                </button>

                                {showTextMenu && (
                                    <div className="absolute left-12 top-0 bg-slate-900/95 backdrop-blur-xl border border-slate-700 rounded-2xl p-3 shadow-2xl z-50 w-64 space-y-2.5 animate-in slide-in-from-left-2">
                                        <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
                                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Add Text to Board</span>
                                            <button onClick={() => setShowTextMenu(false)} className="text-slate-400 hover:text-white text-xs">✕</button>
                                        </div>
                                        <textarea
                                            rows={3}
                                            value={boardTextValue}
                                            onChange={(e) => setBoardTextValue(e.target.value)}
                                            placeholder="Type text (English or Arabic)..."
                                            dir="auto"
                                            className="w-full bg-slate-800 border border-slate-700 rounded-xl px-2.5 py-2 text-xs text-white placeholder-slate-400 outline-none focus:border-emerald-500"
                                        />
                                        <div className="flex items-center justify-between gap-1.5">
                                            <span className="text-[10px] text-slate-400 font-bold">Size:</span>
                                            <div className="flex gap-1">
                                                {[
                                                    { size: 20, label: 'S' },
                                                    { size: 28, label: 'M' },
                                                    { size: 38, label: 'L' },
                                                    { size: 48, label: 'XL' },
                                                ].map(sz => (
                                                    <button
                                                        key={sz.size}
                                                        onClick={() => setBoardTextSize(sz.size)}
                                                        className={`px-2 py-1 rounded-lg text-[10px] font-bold ${
                                                            boardTextSize === sz.size ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                                                        }`}
                                                    >
                                                        {sz.label}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                        <button
                                            onClick={handleAddTextToBoard}
                                            disabled={!boardTextValue.trim()}
                                            className="w-full py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white rounded-xl text-xs font-bold transition-all"
                                        >
                                            ➕ Add to Whiteboard
                                        </button>
                                        <button
                                            onClick={() => {
                                                excalidrawAPI?.setActiveTool({ type: 'text' });
                                                setActiveTool('text');
                                                setShowTextMenu(false);
                                            }}
                                            className="w-full py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-[10px] font-semibold transition-all"
                                        >
                                            Click directly on board to type
                                        </button>
                                    </div>
                                )}
                            </div>

                            {/* 7. Pen Size Selector */}
                            <div className="relative">
                                <button
                                    onClick={() => setShowPenSizeMenu(prev => !prev)}
                                    className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex flex-col items-center justify-center transition-all ${
                                        showPenSizeMenu 
                                            ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30 ring-2 ring-indigo-400' 
                                            : 'bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white'
                                    }`}
                                    title={`Pen Size (${penSize}px)`}
                                >
                                    <span className="text-sm">📏</span>
                                    <span className="text-[7px] font-bold tracking-tighter leading-none mt-0.5 text-indigo-300">
                                        {penSize}px
                                    </span>
                                </button>

                                {showPenSizeMenu && (
                                    <div className="absolute left-12 top-0 bg-slate-900/95 backdrop-blur-xl border border-slate-700 rounded-2xl p-2.5 shadow-2xl z-50 flex flex-col gap-1 w-44 max-h-72 overflow-y-auto animate-in slide-in-from-left-2">
                                        <div className="flex items-center justify-between border-b border-slate-800 pb-1.5 mb-0.5">
                                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Pen Size</span>
                                            <button onClick={() => setShowPenSizeMenu(false)} className="text-slate-400 hover:text-white text-xs">✕</button>
                                        </div>
                                        {[
                                            { size: 0.25, label: '· Micro Tiny (0.25px)' },
                                            { size: 0.5, label: '· Extra Tiny (0.5px)' },
                                            { size: 0.75, label: '· Tiny (0.75px)' },
                                            { size: 1, label: '· Fine (1px)' },
                                            { size: 1.5, label: '– Slim (1.5px)' },
                                            { size: 2, label: '– Normal (2px)' },
                                            { size: 4, label: '━ Broad (4px)' },
                                            { size: 8, label: '▬ Heavy (8px)' },
                                        ].map(p => (
                                            <button
                                                key={p.size}
                                                onClick={() => {
                                                    setPenSize(p.size);
                                                    setShowPenSizeMenu(false);
                                                }}
                                                className={`px-2 py-1.5 rounded-lg text-xs font-semibold text-left transition-all ${
                                                    penSize === p.size
                                                        ? 'bg-indigo-600 text-white shadow-sm'
                                                        : 'text-slate-300 hover:text-white hover:bg-slate-800'
                                                }`}
                                            >
                                                {p.label}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* 8. Clear My Board (Cleaner) */}
                            <button
                                onClick={handleClearOwnBoard}
                                className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex flex-col items-center justify-center bg-rose-950/40 hover:bg-rose-600 text-rose-400 hover:text-white border border-rose-800/40 transition-all shadow-sm"
                                title="Clear My Board (Cleaner)"
                            >
                                <span className="text-base">🗑️</span>
                                <span className="text-[7px] font-bold uppercase tracking-tight mt-0.5">Cleaner</span>
                            </button>

                            {/* 9. Tutor Controls: Push All & Clear All */}
                            {isTutorOrAdmin && activeTab === 'my_board' && (
                                <>
                                    <div className="w-6 h-px bg-slate-700/80 my-0.5" />

                                    {/* Push to All Students */}
                                    <button
                                        onClick={() => handlePush('overwrite')}
                                        className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex flex-col items-center justify-center bg-emerald-600/20 hover:bg-emerald-600 text-emerald-400 hover:text-white border border-emerald-500/30 transition-all shadow-sm"
                                        title="Push your board to all students"
                                    >
                                        <span className="text-base">🚀</span>
                                        <span className="text-[7px] font-bold uppercase tracking-tight mt-0.5">Push All</span>
                                    </button>

                                    {/* Clear All Students' Boards */}
                                    <button
                                        onClick={handleClearAllBoards}
                                        className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex flex-col items-center justify-center bg-rose-900/30 hover:bg-rose-700 text-rose-300 hover:text-white border border-rose-700/40 transition-all shadow-sm"
                                        title="Clear all students boards"
                                    >
                                        <span className="text-base">⚠️</span>
                                        <span className="text-[7px] font-bold uppercase tracking-tight mt-0.5">Clear All</span>
                                    </button>
                                </>
                            )}

                            {/* 10. Screen Share */}
                            {onToggleScreenShare && (
                                <>
                                    <div className="w-6 h-px bg-slate-700/80 my-0.5" />
                                    <button
                                        onClick={onToggleScreenShare}
                                        className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex flex-col items-center justify-center transition-all border ${
                                            isLocalSharing
                                                ? 'bg-purple-600 text-white border-purple-500 shadow-lg shadow-purple-600/40 ring-2 ring-purple-400'
                                                : 'bg-slate-800 hover:bg-purple-700 text-slate-300 hover:text-white border-slate-700'
                                        }`}
                                        title={isLocalSharing ? 'Stop Screen Share' : 'Share Your Screen'}
                                    >
                                        <span className="text-base">{isLocalSharing ? '⏹️' : '🖥️'}</span>
                                        <span className="text-[7px] font-bold uppercase tracking-tight mt-0.5">
                                            {isLocalSharing ? 'Stop' : 'Share'}
                                        </span>
                                    </button>
                                </>
                            )}
                        </div>

                        {/* Mobile collapse / expand toggle tab */}
                        <button
                            onClick={() => setIsLeftToolbarOpen(prev => !prev)}
                            className="mt-1 w-6 h-6 rounded-full bg-slate-800/90 hover:bg-slate-700 text-slate-400 hover:text-white text-[10px] flex items-center justify-center shadow-md border border-slate-700/80 transition-all"
                            title={isLeftToolbarOpen ? 'Collapse Tools' : 'Expand Tools'}
                        >
                            {isLeftToolbarOpen ? '❮' : '❯'}
                        </button>
                    </div>

                    <Excalidraw 
                        name="hidayah_live_board"
                        excalidrawAPI={(api) => {
                            // Write to both state (for JSX deps) and ref (for hot-path callbacks)
                            setExcalidrawAPI(api);
                            excalidrawAPIRef.current = api;
                        }} 
                        onChange={handleBoardChange}
                        viewModeEnabled={false}
                        initialData={{
                            appState: {
                                currentItemStrokeWidth: 1,
                                currentItemStrokeStyle: "solid",
                                currentItemRoughness: 0,
                                currentItemBackgroundColor: "transparent",
                                currentItemFillStyle: "hachure",
                                currentItemOpacity: 100,
                                viewBackgroundColor: "#ffffff",
                                theme: "light",
                                zenModeEnabled: false,
                                gridModeEnabled: false,
                            }
                        }}
                        UIOptions={{
                            canvasActions: {
                                changeViewBackgroundColor: true,
                                clearCanvas: true,
                                export: false,
                                loadScene: false,
                                saveAsImage: true,
                                theme: true,
                            },
                            tools: {
                                arrow: false,
                                line: false,
                            },
                        }}
                    />
                </div>

                {/* Teacher Board Viewer for Students */}
                {role === 'STUDENT' && activeTab === 'teacher_board' && (
                    <div className="flex-1 relative hidayah-whiteboard">
                        <Excalidraw 
                            excalidrawAPI={(api) => {
                                setTeacherViewAPI(api);
                                teacherViewAPIRef.current = api;
                                if (api) {
                                    const files = Object.values(accumulatedTeacherFilesRef.current);
                                    if (files.length > 0) {
                                        try { api.addFiles(files); } catch (_e) {}
                                    }
                                    if (teacherBoardSnapshot) {
                                        try {
                                            api.updateScene({ elements: teacherBoardSnapshot });
                                            fitTeacherBoardToViewport(api, teacherBoardSnapshot);
                                        } catch (_e) {}
                                    }
                                }
                            }}
                            initialData={{ 
                                elements: teacherBoardSnapshot || [],
                                appState: { 
                                    theme: 'light', 
                                    zenModeEnabled: false,
                                    viewBackgroundColor: '#ffffff'
                                }
                            }} 
                            viewModeEnabled={true} 
                            UIOptions={{
                                canvasActions: {
                                    changeViewBackgroundColor: true,
                                    clearCanvas: false,
                                    export: false,
                                    loadScene: false,
                                    saveAsImage: false,
                                    theme: true,
                                },
                                tools: {
                                    arrow: false,
                                    line: false,
                                    freedraw: false,
                                },
                            }}
                        />
                        <div className="absolute top-3 left-3 right-3 sm:right-auto flex flex-wrap items-center gap-2 z-50">
                            <div className="bg-emerald-600 text-white px-3.5 py-2 rounded-xl text-xs font-bold shadow-lg flex items-center gap-2">
                                <span>👨‍🏫 Teacher's Live Board (Read-Only)</span>
                            </div>

                            <button
                                onClick={() => {
                                    const els = teacherViewAPIRef.current?.getSceneElements?.() || teacherBoardSnapshot || [];
                                    fitTeacherBoardToViewport(teacherViewAPIRef.current, els);
                                }}
                                className="bg-slate-900/95 hover:bg-slate-800 text-emerald-300 px-3 py-2 rounded-xl text-xs font-bold shadow-lg border border-slate-700 flex items-center gap-1 transition-all"
                                title="Fit all teacher writing to screen"
                            >
                                <span>🎯 Fit</span>
                            </button>

                            {teacherPages.length > 1 && (
                                <div className="bg-slate-900/95 backdrop-blur-md text-white px-2.5 py-1.5 rounded-xl border border-slate-700 shadow-lg flex items-center gap-1.5 text-xs font-bold">
                                    <button
                                        onClick={() => {
                                            if (teacherPageIdx > 0) {
                                                const prev = teacherPageIdx - 1;
                                                setTeacherPageIdx(prev);
                                                teacherPageIdxRef.current = prev;
                                                const els = teacherPages[prev]?.elements || [];
                                                setTeacherBoardSnapshot(els);
                                                teacherViewAPIRef.current?.updateScene({ elements: els });
                                            }
                                        }}
                                        disabled={teacherPageIdx === 0}
                                        className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-30 transition-all"
                                    >
                                        ◀
                                    </button>
                                    <span className="px-1.5 font-mono text-[11px] text-emerald-300">
                                        Page {teacherPageIdx + 1} / {teacherPages.length}
                                    </span>
                                    <button
                                        onClick={() => {
                                            if (teacherPageIdx < teacherPages.length - 1) {
                                                const next = teacherPageIdx + 1;
                                                setTeacherPageIdx(next);
                                                teacherPageIdxRef.current = next;
                                                const els = teacherPages[next]?.elements || [];
                                                setTeacherBoardSnapshot(els);
                                                teacherViewAPIRef.current?.updateScene({ elements: els });
                                            }
                                        }}
                                        disabled={teacherPageIdx >= teacherPages.length - 1}
                                        className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-30 transition-all"
                                    >
                                        ▶
                                    </button>
                                    <div className="hidden sm:flex items-center gap-1 pl-1 border-l border-slate-700">
                                        {teacherPages.map((tp, idx) => (
                                            <button
                                                key={tp.id || idx}
                                                onClick={() => {
                                                    setTeacherPageIdx(idx);
                                                    teacherPageIdxRef.current = idx;
                                                    const els = tp.elements || [];
                                                    setTeacherBoardSnapshot(els);
                                                    teacherViewAPIRef.current?.updateScene({ elements: els });
                                                }}
                                                className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-all ${
                                                    idx === teacherPageIdx
                                                        ? 'bg-emerald-500 text-slate-950'
                                                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                                                }`}
                                            >
                                                P{idx + 1}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* Student Grid View */}
                {(role === 'TUTOR' || role === 'ADMIN') && activeTab === 'my_class' && (
                    <div className="flex-1 p-4 sm:p-10 overflow-y-auto bg-slate-50">
                        <div className="max-w-6xl mx-auto">
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-8">
                                {Object.keys(studentThumbnails).length === 0 ? (
                                    <div className="col-span-full py-20 text-center bg-white rounded-2xl border-2 border-dashed border-slate-200 p-8 shadow-sm">
                                        <div className="w-20 h-20 bg-emerald-50 rounded-full flex items-center justify-center text-4xl mx-auto mb-4 border border-emerald-100 shadow-sm">🏫</div>
                                        <h3 className="text-xl font-bold text-slate-900 mb-2">Classroom Waiting Room</h3>
                                        <p className="text-slate-500 font-medium max-w-sm mx-auto text-sm mb-6">
                                            Waiting for students to join the whiteboard. As soon as a student connects, their live card will appear here automatically.
                                        </p>
                                        <button 
                                            onClick={() => {
                                                sendMessageRef.current?.(JSON.stringify({ type: 'command', action: 'request_student_boards' }));
                                                toast.info("Checking for connected students...");
                                            }}
                                            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold uppercase tracking-wider rounded-xl transition-all shadow-md active:scale-95 cursor-pointer"
                                        >
                                            🔄 Refresh Students
                                        </button>
                                    </div>
                                ) : (
                                    Object.entries(studentThumbnails).map(([id, data]) => (
                                        <div key={id} className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden hover:shadow-xl transition-all group border-b-4 border-b-emerald-500">
                                            <div className="p-4 sm:p-5 bg-slate-50 border-b border-slate-100 flex justify-between items-center">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-9 h-9 bg-emerald-600 rounded-xl flex items-center justify-center text-white font-bold shadow-md text-sm">
                                                        {data.name?.[0]?.toUpperCase() || 'S'}
                                                    </div>
                                                    <div>
                                                        <span className="font-bold text-slate-800 text-sm truncate max-w-[130px] block">{data.name}</span>
                                                        <span className="text-[10px] text-slate-400 font-medium">Individual Workspace</span>
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-1.5 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
                                                    <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
                                                    <span className="text-[10px] font-bold uppercase text-emerald-700 tracking-wider">Connected</span>
                                                </div>
                                            </div>
                                            <div className="h-48 bg-slate-50/50 p-2 relative flex items-center justify-center border-b border-slate-100 overflow-hidden">
                                                {data.svg && data.svg.startsWith('<svg') ? (
                                                    <div dangerouslySetInnerHTML={{ __html: data.svg }} className="w-full h-full object-contain pointer-events-none opacity-90 group-hover:opacity-100 transition-opacity [&>svg]:w-full [&>svg]:h-full" />
                                                ) : (
                                                    <div className="text-center p-4 select-none">
                                                        <div className="w-12 h-12 rounded-2xl bg-white border border-slate-200 flex items-center justify-center text-2xl mx-auto mb-2 text-slate-400 shadow-sm">
                                                            ✏️
                                                        </div>
                                                        <p className="text-xs font-bold text-slate-700">Student Connected</p>
                                                        <p className="text-[11px] text-slate-400 mt-0.5">Board clean · Ready for drawing</p>
                                                    </div>
                                                )}
                                            </div>
                                            <div className="p-3 bg-white flex gap-2 items-center">
                                                <button 
                                                    onClick={() => handleJoinStudent(id)}
                                                    className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold uppercase tracking-wider rounded-xl transition-all shadow-md shadow-emerald-600/20 active:scale-95 cursor-pointer"
                                                >
                                                    Coach Student
                                                </button>
                                                <button onClick={() => sendReaction(id, '👍')} className="w-9 h-9 bg-slate-50 text-base rounded-xl border border-slate-200 hover:bg-emerald-50 hover:scale-110 transition-all flex items-center justify-center cursor-pointer" title="Thumbs Up">👍</button>
                                                <button onClick={() => sendReaction(id, '⭐')} className="w-9 h-9 bg-slate-50 text-base rounded-xl border border-slate-200 hover:bg-amber-50 hover:scale-110 transition-all flex items-center justify-center cursor-pointer" title="Star Award">⭐</button>
                                                <button onClick={() => sendReaction(id, '❌')} className="w-9 h-9 bg-slate-50 text-base rounded-xl border border-slate-200 hover:bg-rose-50 hover:scale-110 transition-all flex items-center justify-center cursor-pointer" title="Correction">❌</button>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {showMathTools && (
                    <MathToolsPanel 
                        excalidrawAPI={excalidrawAPI} 
                        onClose={() => setShowMathTools(false)} 
                    />
                )}
                {showLibrary && (
                    <LibraryPanel 
                        excalidrawAPI={excalidrawAPI} 
                        onClose={() => setShowLibrary(false)} 
                    />
                )}
                {showExamPanel && (
                    <ExamPanel 
                        role={role}
                        onAssignExam={handleAssignExam}
                        onClose={() => setShowExamPanel(false)} 
                    />
                )}

                </div>{/* end inner flex */}
            </div>
    );
};

export default ExcalidrawWhiteboard;
