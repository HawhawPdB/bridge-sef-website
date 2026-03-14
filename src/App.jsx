import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { sefDatabase2Players, sefDatabase4Players } from '../database_export.js';

// ============================================================================
// 1. CONSTANTES & FONCTIONS PURES
// ============================================================================
const SUIT_ORDER = { '♣': 1, '♦': 2, '♥': 3, '♠': 4, 'SA': 5 };
const SUITS = ['♣', '♦', '♥', '♠', 'SA'];
const LEVELS = [1, 2, 3, 4, 5, 6, 7];

const suitColors = { '♣': '#1e293b', '♦': '#ea580c', '♥': '#b91c1c', '♠': '#1d4ed8', 'SA': '#0f172a' };

const PLAYER_LAYOUT = {
  'SUD': { letter: 'S', angle: 0, col: 'col-start-2', row: 'row-start-3', pos: 'bottom-4 left-1/2 -translate-x-1/2' },
  'OUEST': { letter: 'O', angle: 90, col: 'col-start-1', row: 'row-start-2', pos: 'left-4 top-1/2 -translate-y-1/2' },
  'NORD': { letter: 'N', angle: 180, col: 'col-start-2', row: 'row-start-1', pos: 'top-4 left-1/2 -translate-x-1/2' },
  'EST': { letter: 'E', angle: -90, col: 'col-start-3', row: 'row-start-2', pos: 'right-4 top-1/2 -translate-y-1/2' }
};

const getCartonColors = (suit) => {
  if (suit === 'PASSE') return { bg: '#15803d', text: '#ffffff' };
  if (suit === 'X') return { bg: '#dc2626', text: '#ffffff' };
  if (suit === 'XX') return { bg: '#2563eb', text: '#ffffff' };
  return { bg: '#ffffff', text: suitColors[suit] };
};

const getLogTextStyle = (suit) => suit === 'PASSE' ? '#15803d' : suit === 'X' ? '#dc2626' : suit === 'XX' ? '#2563eb' : suitColors[suit];

// ============================================================================
// 2. COMPOSANT PRINCIPAL
// ============================================================================
export default function App() {
  useEffect(() => { document.title = "SEF"; }, []);

  // --- ÉTATS ---
  const [auctionSequence, setAuctionSequence] = useState([]);
  const [mode, setMode] = useState(4);
  const [dealer, setDealer] = useState('SUD');
  
  const [hoveredBid, setHoveredBid] = useState(null);
  const [hoveredPlayedBidIndex, setHoveredPlayedBidIndex] = useState(null);
  const [pendingLevel, setPendingLevel] = useState(null);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });

  // --- MÉMORISATION DES VARIABLES DE BASE ---
  const currentPlayers = useMemo(() => mode === 4 ? ['SUD', 'OUEST', 'NORD', 'EST'] : ['SUD', 'NORD'], [mode]);
  const dealerIndex = useMemo(() => Math.max(0, currentPlayers.indexOf(dealer)), [currentPlayers, dealer]);
  const currentDatabase = useMemo(() => mode === 4 ? sefDatabase4Players : sefDatabase2Players, [mode]);
  const len = auctionSequence.length;

  // --- MÉMORISATION DE L'ÉTAT DU JEU ---
  const gameState = useMemo(() => {
    const lastNonPassIdx = auctionSequence.findLastIndex(b => b.suit !== 'PASSE');
    const consecutivePasses = lastNonPassIdx === -1 ? len : len - 1 - lastNonPassIdx;
    const lastContractBid = auctionSequence.findLast(b => b.lvl !== '');
    const hasContractBid = !!lastContractBid;

    const isFinished = mode === 4
      ? (!hasContractBid && consecutivePasses >= 4) || (hasContractBid && consecutivePasses >= 3)
      : (!hasContractBid && consecutivePasses >= 2) || (hasContractBid && consecutivePasses >= 1);

    return { lastNonPassIdx, consecutivePasses, lastContractBid, isFinished };
  }, [auctionSequence, mode, len]);

  // --- FONCTIONS OPTIMISÉES ---
  const isDisabled = useCallback((lvl, suit) => {
    if (gameState.isFinished) return true;
    if (gameState.lastContractBid) {
      if (lvl < gameState.lastContractBid.lvl) return true;
      if (lvl === gameState.lastContractBid.lvl && SUIT_ORDER[suit] <= SUIT_ORDER[gameState.lastContractBid.suit]) return true;
    }
    return false;
  }, [gameState]);

  const isSpecialDisabled = useCallback((type) => {
    if (gameState.isFinished || mode === 2) return true;
    if (type === 'PASSE') return false;
    if (gameState.lastNonPassIdx === -1) return true;

    const lastActionBid = auctionSequence[gameState.lastNonPassIdx];
    const isOpponent = (len - gameState.lastNonPassIdx) % 2 !== 0;

    if (type === 'X') return !isOpponent || lastActionBid.suit === 'X' || lastActionBid.suit === 'XX';
    if (type === 'XX') return !isOpponent || lastActionBid.suit !== 'X';
  }, [gameState, mode, auctionSequence, len]);

  const handleBid = useCallback((lvl, suit) => {
    setHoveredBid(null);
    setPendingLevel(null);
    setAuctionSequence(prev => [...prev, { lvl, suit }]);
  }, []);

  const handleUndo = useCallback(() => {
    if (len > 0) setAuctionSequence(prev => prev.slice(0, -1));
    setHoveredBid(null);
    setHoveredPlayedBidIndex(null);
    setPendingLevel(null);
  }, [len]);

  const handleReset = useCallback(() => {
    setAuctionSequence([]);
    setHoveredBid(null);
    setHoveredPlayedBidIndex(null);
    setPendingLevel(null);
  }, []);

  // --- ÉCOUTEUR CLAVIER ---
  useEffect(() => {
    const handleKeyDown = (e) => {
      const key = e.key.toLowerCase();
      if (key === 'enter') { e.preventDefault(); return handleReset(); }
      if (e.target.tagName === 'BUTTON' && e.key === ' ') return;
      if (key === 'escape') return setPendingLevel(null);
      if (key === 'backspace') return handleUndo();
      
      if (len === 0 && !pendingLevel) {
        const dMap = { arrowup: 'NORD', z: 'NORD', arrowdown: 'SUD', s: 'SUD', arrowleft: 'OUEST', q: 'OUEST', arrowright: 'EST', d: 'EST' };
        if (dMap[key] && currentPlayers.includes(dMap[key])) { e.preventDefault(); return setDealer(dMap[key]); }
      }

      if (key === ' ') { e.preventDefault(); return !gameState.isFinished && handleBid('', 'PASSE'); }
      if (key === 'x' && !isSpecialDisabled('X')) return handleBid('', 'X');
      if (key === 'r' && !isSpecialDisabled('XX')) return handleBid('', 'XX');

      if (['1', '2', '3', '4', '5', '6', '7'].includes(key)) {
        const lvl = parseInt(key, 10);
        const validSuits = SUITS.filter(suit => !isDisabled(lvl, suit));
        if (validSuits.length === 1) handleBid(lvl, validSuits[0]);
        else if (validSuits.length > 1) setPendingLevel(lvl);
        else setPendingLevel(null);
      } else if (pendingLevel) {
        const suitMap = { t: '♣', k: '♦', c: '♥', p: '♠', s: 'SA' };
        if (suitMap[key] && !isDisabled(pendingLevel, suitMap[key])) handleBid(pendingLevel, suitMap[key]);
        else setPendingLevel(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [auctionSequence, pendingLevel, mode, dealer, gameState.isFinished, handleBid, handleReset, handleUndo, isDisabled, isSpecialDisabled, currentPlayers, len]);

  // --- RÉSOLUTION DES DONNÉES ---
// --- RÉSOLUTION DES DONNÉES (Avec mémoire des passes restaurée !) ---
  const resolveBidData = useCallback((evalSeq, playerIndex) => {
    if (!evalSeq?.length) return { h: '-', dist: {}, desc: '' };

    // 1. On cherche d'abord la séquence complète exacte (car certains "Passes" ont un sens précis dans le SEF)
    const key = evalSeq.map(b => b.lvl ? `${b.lvl}${b.suit}` : b.suit).join('-');
    if (currentDatabase[key]) return currentDatabase[key];

    const lastBid = evalSeq[evalSeq.length - 1];

    // 2. Si c'est un PASSE, on fait appel à la mémoire du joueur
    if (lastBid.suit === 'PASSE' && playerIndex !== undefined) {
      const hasOpened = evalSeq.some(b => b.lvl !== '');
      
      // On cherche l'index de la DERNIÈRE enchère NON-PASSE de CE joueur précis
      const lastNonPassIdx = evalSeq.findLastIndex((b, i) => (dealerIndex + i) % mode === playerIndex && b.suit !== 'PASSE');

      if (lastNonPassIdx !== -1) {
        // Le joueur a déjà parlé ! On remonte le temps jusqu'à sa dernière annonce pour garder ses stats affichées
        const seqToLastNonPass = evalSeq.slice(0, lastNonPassIdx + 1);
        const keyToLastNonPass = seqToLastNonPass.map(b => b.lvl ? `${b.lvl}${b.suit}` : b.suit).join('-');
        const prevBid = evalSeq[lastNonPassIdx];
        
        return currentDatabase[keyToLastNonPass] || currentDatabase[prevBid.lvl ? `${prevBid.lvl}${prevBid.suit}` : prevBid.suit] || { h: '-', dist: {}, desc: '' };
      } else if (!hasOpened) {
        // Personne n'a ouvert et le joueur n'a jamais parlé : c'est un passe d'entrée
        return { h: '0-11', dist: {}, desc: '' };
      }
    }

    // 3. Fallback standard sur l'enchère isolée
    return currentDatabase[lastBid.lvl ? `${lastBid.lvl}${lastBid.suit}` : lastBid.suit] || { h: '-', dist: {}, desc: '' };
  }, [currentDatabase, dealerIndex, mode]);

  // --- PRÉPARATION DES DONNÉES ---
  const { logRows, bidsByPlayer, playerStats } = useMemo(() => {
    const paddedBids = [...Array(dealerIndex).fill(null), ...auctionSequence];
    const logs = Array.from({ length: Math.ceil(paddedBids.length / mode) || 1 }, (_, i) => {
      const row = paddedBids.slice(i * mode, i * mode + mode);
      return [...row, ...Array(mode - row.length).fill(null)];
    });

    const bidsByP = currentPlayers.map((_, idx) => 
      auctionSequence.map((b, i) => ({ ...b, absoluteIndex: i })).filter((_, i) => (dealerIndex + i) % mode === idx)
    );

    const stats = currentPlayers.map((_, pIdx) => {
      const lastIdx = auctionSequence.findLastIndex((_, i) => (dealerIndex + i) % mode === pIdx);
      // On transmet l'index du joueur (pIdx) pour que resolveBidData puisse fouiller dans SON historique !
      return lastIdx === -1 ? { h: '-', dist: {}, desc: '' } : resolveBidData(auctionSequence.slice(0, lastIdx + 1), pIdx);
    });

    return { logRows: logs, bidsByPlayer: bidsByP, playerStats: stats };
  }, [auctionSequence, dealerIndex, mode, currentPlayers, resolveBidData]);

  // --- DONNÉES DE LA BULLE ---
const tooltipInfo = useMemo(() => {
    // Cas 1 : Survol d'un bouton de la Bidbox (Aperçu futur)
    if (hoveredBid) {
      const currentPlayerTurn = (dealerIndex + auctionSequence.length) % mode;
      return { 
        data: resolveBidData([...auctionSequence, hoveredBid], currentPlayerTurn), 
        title: `Aperçu : ${hoveredBid.lvl}${hoveredBid.suit === 'PASSE' ? 'PASS' : hoveredBid.suit}` 
      };
    }
    // Cas 2 : Survol d'une enchère déjà jouée (Table ou Tableau de log)
    if (hoveredPlayedBidIndex !== null) {
      const bid = auctionSequence[hoveredPlayedBidIndex];
      if (!bid) return null; // Sécurité
      const playerWhoPlayed = (dealerIndex + hoveredPlayedBidIndex) % mode;
      return { 
        data: resolveBidData(auctionSequence.slice(0, hoveredPlayedBidIndex + 1), playerWhoPlayed), 
        title: `Enchère : ${bid.lvl}${bid.suit === 'PASSE' ? 'PASS' : bid.suit}` 
      };
    }
    return null;
  }, [hoveredBid, hoveredPlayedBidIndex, auctionSequence, resolveBidData, dealerIndex, mode]);
  // --- RENDU CARTONS TABLE ---
  const renderCartons = (bids, angle = 0) => (
    <div className="group flex flex-row justify-center items-center" style={{ transform: `rotate(${angle}deg)` }}>
      <AnimatePresence>
        {bids.map((bid, i) => {
          const colors = getCartonColors(bid.suit);
          const isHovered = hoveredPlayedBidIndex === bid.absoluteIndex;
          const isDimmed = hoveredPlayedBidIndex !== null && !isHovered;

          return (
            <motion.div
              key={bid.absoluteIndex}
              initial={{ opacity: 0, x: -15, y: 8 }}
              animate={{ opacity: isDimmed ? 0.4 : 1, x: 0, y: 0, scale: isHovered ? 1.05 : 1 }}
              exit={{ opacity: 0, scale: 0.5, transition: { duration: 0.2 } }}
              onMouseEnter={() => setHoveredPlayedBidIndex(bid.absoluteIndex)}
              onMouseLeave={() => setHoveredPlayedBidIndex(null)}
              className="transition-all duration-300 group-hover:opacity-40 hover:!opacity-100 hover:scale-110 hover:!z-50"
              style={{
                marginLeft: i > 0 ? '-40px' : '0px',
                zIndex: isHovered ? 50 : i,
                backgroundColor: colors.bg, color: colors.text,
                width: '74px', height: '46px', borderRadius: '6px', /* Légèrement réduit pour fit */
                border: '1px solid #000000', flexShrink: 0,
                boxShadow: isHovered ? '0 8px 15px rgba(0,0,0,0.5)' : '0 4px 6px -1px rgba(0,0,0,0.3)',
                position: 'relative', cursor: 'help'
              }}
            >
              <span className="absolute top-[4px] left-[6px] text-[17px] font-black tracking-tighter">
                {bid.lvl}{bid.suit === 'PASSE' ? 'PASS' : bid.suit}
              </span>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );

  // ============================================================================
  // 3. RENDU PRINCIPAL 100% ÉCRAN
  // ============================================================================
  return (
    /* h-screen et overflow-hidden empêchent tout scroll de la page entière */
    <div className="h-screen w-screen overflow-hidden flex flex-col items-center pt-2 pb-6 px-4 font-sans bg-gradient-to-br from-[#1e293b] via-[#312e81] to-[#0f172a]" onMouseMove={(e) => setMousePos({ x: e.clientX, y: e.clientY })}>
      
      {/* BULLE FLOTTANTE */}
      {tooltipInfo && (
        <div style={{ position: 'fixed', top: mousePos.y + 15, left: mousePos.x - 275, backgroundColor: '#ffffff', border: '2px solid #94a3b8', borderRadius: '12px', padding: '16px', width: '260px', zIndex: 99999, boxShadow: '0 10px 25px rgba(0,0,0,0.5)', color: '#0f172a', pointerEvents: 'none', display: 'flex', flexDirection: 'column' }}>
          <div style={{ borderBottom: '1px solid #e2e8f0', paddingBottom: '8px', marginBottom: '12px', display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ fontWeight: '900', fontSize: '12px', textTransform: 'uppercase' }}>{tooltipInfo.title}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', backgroundColor: '#eff6ff', padding: '8px 12px', borderRadius: '8px', border: '1px solid #bfdbfe' }}>
            <span style={{ fontSize: '11px', color: '#1e40af', fontWeight: 'bold', textTransform: 'uppercase' }}>Points</span>
            <span style={{ fontSize: '24px', fontWeight: '900', color: '#1d4ed8' }}>{tooltipInfo.data.h}</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px', marginBottom: '16px' }}>
            {['♣', '♦', '♥', '♠'].map(s => (
              <div key={s} style={{ backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '8px 0', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <span style={{ fontSize: '16px', color: suitColors[s] }}>{s}</span>
                <span style={{ fontSize: '14px', fontWeight: '900', marginTop: '6px' }}>{tooltipInfo.data.dist[s] || '-'}</span>
              </div>
            ))}
          </div>
          {tooltipInfo.data.desc && (
            <div style={{ textAlign: 'center', paddingTop: '12px', borderTop: '1px solid #e2e8f0' }}>
              <p style={{ fontSize: '12px', fontStyle: 'italic', color: '#475569', margin: 0 }}>{tooltipInfo.data.desc}</p>
            </div>
          )}
        </div>
      )}

      {/* TITRE (Marges réduites) */}
      <h1 className="text-2xl md:text-3xl font-black mb-4 italic border-b-4 border-yellow-400/90 pb-1 uppercase tracking-tight drop-shadow-lg text-white text-center flex-shrink-0">
        Analyseur Multi-Mains SEF
      </h1>

      {/* CONTENEUR GLOBAL DES 3 COLONNES - Prend 100% de la hauteur restante */}
      <div className="flex-1 w-full max-w-[1240px] flex flex-row items-stretch justify-center gap-6 min-h-0">
        
        {/* ================= COLONNE GAUCHE (Paramètres + Log + Stats) ================= */}
        <div className="w-[360px] flex flex-col gap-4 flex-shrink-0">
          
          {/* NOUVEAU BLOC : Paramètres (Mode + Donneur) */}
          <div className="bg-slate-900/60 backdrop-blur-md rounded-2xl p-3 shadow-xl border border-slate-700/50 flex flex-col gap-3 flex-shrink-0">
            <div className="flex gap-2 w-full">
              {[2, 4].map(m => (
                <button key={m} onClick={() => { setMode(m); setDealer('SUD'); handleReset(); }} className={`flex-1 py-2 rounded-xl font-black text-xs uppercase tracking-widest transition-all duration-300 border ${mode === m ? 'bg-gradient-to-br from-indigo-500 to-indigo-600 text-white border-indigo-400 shadow-[0_0_15px_rgba(99,102,241,0.5)] z-10' : 'bg-slate-800/40 text-slate-500 border-slate-700/50 hover:bg-slate-800/80 hover:text-slate-300'}`}>{m} Joueurs</button>
              ))}
            </div>
            <div className="flex flex-col gap-1.5 w-full">
              <span className="text-slate-400 font-black text-[10px] uppercase tracking-widest pl-1">Donneur :</span>
              <div className="flex gap-1.5 w-full">
                {currentPlayers.map(p => (
                  <button key={p} disabled={len > 0} onClick={() => setDealer(p)} className={`flex-1 py-2 rounded-xl font-black text-[10px] uppercase tracking-wider transition-all duration-300 border ${dealer === p ? 'bg-gradient-to-br from-amber-500 to-amber-600 text-white border-amber-400 shadow-[0_0_15px_rgba(245,158,11,0.5)] z-10' : 'bg-slate-800/40 text-slate-500 border-slate-700/50 hover:bg-slate-800/80 hover:text-slate-300'} ${len > 0 ? 'opacity-20 cursor-not-allowed' : ''}`}>{p}</button>
                ))}
              </div>
            </div>
          </div>

          {/* BLOC : Tableau récapitulatif (Prend l'espace dispo et scrolle en interne si besoin) */}
          <div className="bg-[#a69d97] rounded-[2rem] shadow-2xl overflow-hidden border-4 border-[#8a827c] flex flex-col p-3 flex-1 min-h-0">
            <div className="flex-1 overflow-y-auto px-1 scrollbar-hide">
              <div className={`grid gap-1 mb-3 border-b-2 border-[#8a827c] pb-2 ${mode === 4 ? 'grid-cols-4' : 'grid-cols-2'}`}>
                {currentPlayers.map(p => (<div key={p} className="text-center font-black text-[11px] text-slate-900 uppercase">{p}</div>))}
              </div>
              <div className="flex flex-col gap-2">
                {logRows.map((row, rIdx) => (
                  <div key={rIdx} className={`grid gap-1 ${mode === 4 ? 'grid-cols-4' : 'grid-cols-2'}`}>
                    {row.map((bid, cIdx) => (
                      <div key={cIdx} className="h-9 flex items-center justify-center">
                        {bid ? (<span className="px-1 py-1 rounded flex items-center justify-center font-black text-[13px] bg-slate-50 shadow border border-[#8a827c] w-full" style={{ color: getLogTextStyle(bid.suit) }}>{bid.lvl}{bid.suit === 'PASSE' ? 'Passe' : bid.suit}</span>) : (<span className="text-transparent select-none">-</span>)}
                      </div>
                    ))}
                  </div>
                ))}
                {!logRows[0]?.some(b => b) && <div className="text-center text-slate-800 text-xs font-bold italic mt-4">Aucune enchère en cours.</div>}
              </div>
            </div>
          </div>

          {/* BLOC : Fiches joueurs */}
          <div className="grid grid-cols-2 gap-3 w-full flex-shrink-0">
            {currentPlayers.map((name, idx) => {
              const data = playerStats[idx];
              return (
                <div key={name} className="bg-slate-900/60 backdrop-blur-md rounded-xl p-2.5 flex flex-col shadow-xl border border-slate-700/50 min-w-0">
                  <div className="flex justify-between items-center border-b border-white/10 pb-1.5 mb-1.5">
                    <span className={`font-black text-xs tracking-wider truncate ${name === 'SUD' ? 'text-green-400' : name === 'NORD' ? 'text-blue-400' : name === 'EST' ? 'text-rose-400' : 'text-orange-400'}`}>{name}</span>
                    <span className="text-[10px] text-slate-300 font-bold bg-slate-950/50 px-1.5 py-0.5 rounded border border-white/5 shadow-inner"><span className="text-yellow-400 font-black">{data.h}</span> pts</span>
                  </div>
                  <div className="grid grid-cols-4 gap-1 mb-1.5">
                    {['♣', '♦', '♥', '♠'].map(s => (
                      <div key={s} className="rounded py-1 flex flex-col items-center bg-slate-950/50 border border-white/5 shadow-inner"><span className="text-sm drop-shadow-sm leading-none" style={{ color: suitColors[s] }}>{s}</span><span className="text-xs font-black text-slate-50 mt-1 leading-none">{data.dist[s] || '-'}</span></div>
                    ))}
                  </div>
                  <div className={`mt-auto flex items-center justify-center min-h-[24px] ${data.desc ? 'pt-1.5 border-t border-white/10' : ''}`}><p className="text-[10px] italic text-center leading-tight text-slate-300 px-1 line-clamp-2">{data.desc}</p></div>
                </div>
              );
            })}
          </div>
        </div>

        {/* ================= COLONNE CENTRALE (Table de Bridge) ================= */}
        <div className="flex flex-col justify-center items-center flex-1 min-w-[350px] max-w-[440px]">
          <div className="relative w-full aspect-square bg-gradient-to-br from-[#0f5132] to-[#064e3b] rounded-[40px] border-[8px] border-[#2c2c2c] shadow-[0_20px_40px_rgba(0,0,0,0.5)] overflow-hidden">
             <div className="grid grid-cols-3 grid-rows-3 w-full h-full relative z-10">
                {currentPlayers.map((name, idx) => {
                  const p = PLAYER_LAYOUT[name];
                  return (
                    <div key={p.letter} className={`${p.col} ${p.row} relative flex items-center justify-center`}>
                        <div className={`absolute ${p.pos} flex items-center gap-2`}><span className="text-2xl font-black uppercase drop-shadow-md text-white/40">{p.letter}</span></div>
                        <div className="z-10">{renderCartons(bidsByPlayer[idx], p.angle)}</div>
                    </div>
                  );
                })}
                <div className="col-start-2 row-start-2 flex items-center justify-center opacity-10 pointer-events-none"><span className="text-5xl tracking-tighter drop-shadow-md text-white">♠♥♦♣</span></div>
             </div>
          </div>
        </div>

        {/* ================= COLONNE DROITE (Bidbox + Actions) ================= */}
        <div className="w-[320px] flex flex-col justify-center gap-4 flex-shrink-0">
          
          <div className={`p-4 pb-5 rounded-[2rem] shadow-2xl transition-all w-full border border-slate-300 flex flex-col ${gameState.isFinished ? 'bg-slate-200 opacity-90' : 'bg-slate-50'}`}>
            <h2 className="text-center font-black text-base uppercase mb-4 border-b border-slate-200 pb-2 flex flex-col items-center gap-1">
              <span className="text-slate-600 text-[11px] tracking-widest">Boîte d'enchères</span>
              {gameState.isFinished && (<span className="text-yellow-800 bg-yellow-100 px-2 py-0.5 rounded-full text-[10px] border border-yellow-300 shadow-sm">Terminées</span>)}
            </h2>
            
<div className="grid grid-cols-5 gap-2">
              {/* Plus de symboles en haut, on boucle directement sur les paliers et les couleurs */}
              {LEVELS.map(lvl => SUITS.map(suit => {
                const blocked = isDisabled(lvl, suit);
                return (
                  <button 
                    key={lvl + suit} 
                    disabled={blocked} 
                    onClick={() => handleBid(lvl, suit)} 
                    onMouseEnter={() => !blocked && setHoveredBid({ lvl, suit })} 
                    onMouseLeave={() => setHoveredBid(null)} 
                    style={{ color: blocked ? '#cbd5e1' : suitColors[suit] }} 
                    /* 👇 Hauteur augmentée à h-[48px] pour un meilleur confort de clic */
                    className={`h-[48px] rounded-xl font-black text-base transition-all duration-200 border ${
                      blocked 
                        ? 'bg-slate-100/60 border-transparent shadow-none cursor-not-allowed opacity-60' 
                        : pendingLevel === lvl 
                          ? 'bg-indigo-50 border-indigo-400 ring-2 ring-indigo-400 scale-[1.05] z-10 shadow-md' 
                          : 'bg-gradient-to-b from-white to-slate-50 border-slate-200 shadow-sm hover:shadow-md hover:-translate-y-[1px] hover:border-slate-300'
                    }`}
                  >
                    {lvl}{suit}
                  </button>
                );
              }))}
            </div>

            <div className="grid grid-cols-3 gap-2 mt-4">
              {[
                { id: 'XX', classes: 'from-blue-500 to-blue-600 border-blue-700' }, 
                { id: 'PASSE', classes: 'from-emerald-500 to-emerald-600 border-emerald-700', dis: gameState.isFinished }, 
                { id: 'X', classes: 'from-rose-500 to-rose-600 border-rose-700' }
              ].map(btn => {
                const disabled = btn.dis ?? isSpecialDisabled(btn.id);
                return (
                  <button key={btn.id} disabled={disabled} onClick={() => handleBid('', btn.id)} onMouseEnter={() => !disabled && setHoveredBid({ lvl: '', suit: btn.id })} onMouseLeave={() => setHoveredBid(null)} className={`h-[48px] rounded-xl font-black text-base transition-all duration-200 border ${disabled ? 'bg-slate-100/60 text-slate-300 border-transparent cursor-not-allowed opacity-60 shadow-none' : `bg-gradient-to-b ${btn.classes} text-white shadow-sm hover:shadow-md hover:-translate-y-[1px] active:translate-y-[1px] active:shadow-inner`}`}>
                    {btn.id}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex gap-3 mt-2">
              <button disabled={len === 0} onClick={handleUndo} className={`flex-1 py-3 rounded-xl font-black text-xs uppercase tracking-widest transition-all duration-200 border ${len === 0 ? 'bg-slate-200/50 text-slate-400 border-transparent cursor-not-allowed shadow-none' : 'bg-slate-700 text-white border-slate-600 shadow-md hover:bg-slate-800 hover:-translate-y-[1px] active:translate-y-[1px]'}`}>Annuler</button>
              <button onClick={handleReset} className="flex-1 py-3 rounded-xl font-black text-xs uppercase tracking-widest transition-all duration-200 border bg-rose-600 text-white border-rose-500 shadow-[0_4px_10px_rgba(225,29,72,0.3)] hover:bg-rose-700 hover:shadow-[0_6px_15px_rgba(225,29,72,0.4)] hover:-translate-y-[1px] active:translate-y-[1px]">Reset</button>
          </div>

        </div>
      </div>
    </div>
  );
}