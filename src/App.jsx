import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

// ============================================================================
// IMPORTATION MAGIQUE DE TA BASE EXCEL
// ============================================================================
import { sefDatabase2Players, sefDatabase4Players } from '../database_export.js';

// ============================================================================
// 1. CONSTANTES & CONFIGURATION
// ============================================================================

const SUIT_ORDER = { '♣': 1, '♦': 2, '♥': 3, '♠': 4, 'SA': 5 };
const SUITS = ['♣', '♦', '♥', '♠', 'SA'];
const LEVELS = [1, 2, 3, 4, 5, 6, 7];

// COULEURS SPÉCIFIQUES DES ENSEIGNES (légèrement ajustées pour un fond clair)
const suitColors = {
  '♣': '#1e293b', // Gris très foncé/Noir
  '♦': '#ea580c', // Orange
  '♥': '#b91c1c', // Rouge
  '♠': '#1d4ed8', // Bleu
  'SA': '#0f172a' // Noir
};

const PLAYER_LAYOUT = {
  'SUD': { letter: 'S', angle: 0, col: 'col-start-2', row: 'row-start-3', pos: 'bottom-5 left-1/2 -translate-x-1/2' },
  'OUEST': { letter: 'O', angle: 90, col: 'col-start-1', row: 'row-start-2', pos: 'left-5 top-1/2 -translate-y-1/2' },
  'NORD': { letter: 'N', angle: 180, col: 'col-start-2', row: 'row-start-1', pos: 'top-5 left-1/2 -translate-x-1/2' },
  'EST': { letter: 'E', angle: -90, col: 'col-start-3', row: 'row-start-2', pos: 'right-5 top-1/2 -translate-y-1/2' }
};

// ============================================================================
// 2. COMPOSANT PRINCIPAL
// ============================================================================

function App() {
  const [auctionSequence, setAuctionSequence] = useState([]);
  const [mode, setMode] = useState(4); 

  const PLAYERS = mode === 4 ? ['SUD', 'OUEST', 'NORD', 'EST'] : ['SUD', 'NORD'];
  const len = auctionSequence.length;

  const currentDatabase = mode === 4 ? sefDatabase4Players : sefDatabase2Players;

  // --- LOGIQUE DE FIN ---
  let isFinished = false;
  if (mode === 4) {
    const isAllPass = len > 0 && auctionSequence.every(b => b.suit === 'PASSE');
    isFinished = (len === 4 && isAllPass) || (len >= 3 && !isAllPass && auctionSequence.slice(-3).every(b => b.suit === 'PASSE'));
  } else {
    isFinished = len > 0 && auctionSequence[len - 1].suit === 'PASSE';
  }
  
  const activePlayerIndex = isFinished ? null : len % mode;
  const activePlayerName = isFinished ? 'Terminé' : PLAYERS[activePlayerIndex];
  const lastContractBid = [...auctionSequence].reverse().find(b => b.lvl !== '');

  const getLastAction = () => {
    for (let i = len - 1; i >= 0; i--) {
      if (auctionSequence[i].suit !== 'PASSE') return { bid: auctionSequence[i], index: i };
    }
    return null;
  };

  const isDisabled = (lvl, suit) => {
    if (isFinished) return true;
    if (lastContractBid) {
      if (lvl < lastContractBid.lvl) return true;
      if (lvl === lastContractBid.lvl && SUIT_ORDER[suit] <= SUIT_ORDER[lastContractBid.suit]) return true;
    }
    const currentSeq = auctionSequence.map(b => b.lvl !== '' ? `${b.lvl}${b.suit}` : b.suit).join('-');
    const nextBidStr = `${lvl}${suit}`;
    const prospectiveKey = currentSeq ? `${currentSeq}-${nextBidStr}` : nextBidStr;
    if (!currentDatabase[prospectiveKey]) return true;
    return false;
  };

  const isSpecialDisabled = (type) => {
    if (isFinished) return true;
    if (type === 'PASSE') return false; 
    if (mode === 2) return true; 
    const lastAction = getLastAction();
    if (!lastAction) return true; 
    const isOpponent = (len - lastAction.index) % 2 !== 0;
    if (type === 'X') return !isOpponent || lastAction.bid.suit === 'X' || lastAction.bid.suit === 'XX';
    if (type === 'XX') return !isOpponent || lastAction.bid.suit !== 'X';
  };

  const handleUndo = () => {
    if (auctionSequence.length > 0) setAuctionSequence(auctionSequence.slice(0, -1));
  };

  const handleReset = () => setAuctionSequence([]);
  const handleModeChange = (newMode) => { setMode(newMode); setAuctionSequence([]); };

  const getPlayerData = (playerIndex) => {
    const playerBids = auctionSequence.filter((_, i) => i % mode === playerIndex);
    if (playerBids.length === 0) return { h: '-', dist: {}, desc: 'En attente...' };

    const lastBidIndex = auctionSequence.findLastIndex((_, i) => i % mode === playerIndex);
    const sequenceUpToBid = auctionSequence.slice(0, lastBidIndex + 1);
    const sequenceKey = sequenceUpToBid.map(b => b.lvl !== '' ? `${b.lvl}${b.suit}` : b.suit).join('-');
    
    const fallbackKey = playerBids[playerBids.length - 1].lvl !== '' ? `${playerBids[playerBids.length - 1].lvl}${playerBids[playerBids.length - 1].suit}` : playerBids[playerBids.length - 1].suit;

    const dbInfo = currentDatabase[sequenceKey] || currentDatabase[fallbackKey] || { h: '-', dist: {}, desc: `Annonce : ${fallbackKey}` };
    return { ...dbInfo };
  };

  const getCartonColors = (suit) => {
    if (suit === 'PASSE') return { bg: '#15803d', text: '#ffffff' }; 
    if (suit === 'X') return { bg: '#dc2626', text: '#ffffff' };     
    if (suit === 'XX') return { bg: '#2563eb', text: '#ffffff' };    
    return { bg: '#ffffff', text: suitColors[suit] }; 
  };

  const renderCartons = (bids, angle = 0) => (
    <div style={{ display: 'flex', flexDirection: 'row', justifyContent: 'center', alignItems: 'center', transform: `rotate(${angle}deg)` }}>
      <AnimatePresence>
        {bids.map((bid, i) => {
          const colors = getCartonColors(bid.suit);
          return (
            <motion.div
              key={i}
              initial={{ opacity: 0, x: -15, y: 8 }}
              animate={{ opacity: 1, x: 0, y: 0 }}
              exit={{ opacity: 0, scale: 0.5, transition: { duration: 0.2 } }}
              style={{ 
                marginLeft: i > 0 ? '-52px' : '0px', 
                zIndex: i, 
                backgroundColor: colors.bg, color: colors.text,
                width: '80px', height: '48px', 
                borderRadius: '6px', 
                border: '2px solid rgba(0,0,0,0.6)', flexShrink: 0,
                boxShadow: '2px 3px 5px rgba(0,0,0,0.3)', position: 'relative'
              }}
            >
              <span style={{ position: 'absolute', top: '5px', left: '8px', fontSize: '18px', fontWeight: '900', letterSpacing: '-0.5px' }}>
                {bid.lvl}{bid.suit === 'PASSE' ? 'PASS' : bid.suit}
              </span>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );

  const bidsByPlayer = PLAYERS.map((_, idx) => auctionSequence.filter((_, i) => i % mode === idx));

  // ============================================================================
  // 3. RENDU DE L'INTERFACE
  // ============================================================================
  return (
    <div className="min-h-screen flex flex-col items-center p-6 font-sans overflow-x-hidden bg-gradient-to-br from-[#a69d97] via-[#8a827c] to-[#4f4a46]">
      
      <div className="flex flex-col items-center mb-6">
        <h1 className="text-3xl font-black mb-2 italic border-b-4 border-yellow-500 pb-2 uppercase tracking-tight drop-shadow-md text-slate-50 text-center">
          Analyseur Multi-Mains SEF
        </h1>
      </div>

      <div className="flex flex-row items-start justify-center gap-10 w-full max-w-[1280px]">
        
        {/* ================= COLONNE GAUCHE ================= */}
        <div className="flex flex-col gap-6 w-[640px] shrink-0">
          
          {/* Tapis de jeu affiné */}
          <div className="relative w-[480px] h-[480px] mx-auto bg-gradient-to-br from-[#0f5132] to-[#064e3b] rounded-[40px] border-[10px] border-[#2c2c2c] shadow-[0_15px_30px_rgba(0,0,0,0.4)] overflow-hidden mt-2">
             <div className="grid grid-cols-3 grid-rows-3 w-full h-full relative z-10">
                {PLAYERS.map((name, idx) => {
                  const p = PLAYER_LAYOUT[name];
                  const isActive = activePlayerIndex === idx;
                  return (
                    <div key={p.letter} className={`${p.col} ${p.row} relative flex items-center justify-center`}>
                        <div className={`absolute ${p.pos} flex items-center gap-2`}>
                          <span className={`text-3xl font-black uppercase drop-shadow-md transition-colors ${isActive ? 'text-yellow-400' : 'text-white/30'}`}>
                            {p.letter}
                          </span>
                        </div>
                        <div className="z-10">{renderCartons(bidsByPlayer[idx], p.angle)}</div>
                    </div>
                  );
                })}
                <div className="col-start-2 row-start-2 flex items-center justify-center opacity-10 pointer-events-none">
                  <span className="text-7xl tracking-tighter drop-shadow-md text-white">♠♥♦♣</span>
                </div>
             </div>
          </div>

          {/* Fiches Joueurs (Fond plus sombre pour contraster avec le texte blanc) */}
          <div className={`grid gap-4 ${mode === 4 ? 'grid-cols-4' : 'grid-cols-2 w-[480px] mx-auto'}`}>
            {PLAYERS.map((name, idx) => {
              const data = getPlayerData(idx);
              const isTurn = activePlayerIndex === idx;
              
              return (
                <div key={name} className={`bg-slate-900/60 backdrop-blur-md rounded-xl p-3 flex flex-col shadow-xl transition-all border-2 ${isTurn ? 'border-yellow-500' : 'border-white/10'}`}>
                  
                  <div className="flex justify-between items-center border-b border-white/10 pb-1.5 mb-2">
                    <span className={`font-black text-xs ${name === 'SUD' ? 'text-green-400' : name === 'NORD' ? 'text-blue-400' : 'text-orange-400'}`}>{name}</span>
                  </div>
                  
                  <div className="flex justify-between items-center mb-3 px-2 bg-black/40 py-1.5 rounded-lg border border-white/5">
                    <span className="text-[10px] text-slate-300 font-bold uppercase tracking-wider">Points</span>
                    <span className="text-xl font-black text-yellow-400 drop-shadow-sm">{data.h}</span>
                  </div>

                  <div className="grid grid-cols-4 gap-1 mb-3">
                    {['♣', '♦', '♥', '♠'].map(s => (
                      <div key={s} className="bg-black/40 rounded-lg py-1.5 flex flex-col items-center border border-white/5">
                        <span className="text-sm drop-shadow-sm" style={{ color: suitColors[s] }}>{s}</span>
                        <span className="text-[11px] font-bold mt-0.5 text-slate-100">{data.dist[s] || '-'}</span>
                      </div>
                    ))}
                  </div>

                  <div className="mt-auto pt-2 border-t border-white/10">
                    <p className="text-[11px] text-slate-200 italic text-center leading-tight">{data.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* ================= COLONNE DROITE : BOÎTE D'ENCHÈRES ================= */}
        <div className="w-[320px] shrink-0 flex flex-col">
          
          <div className="flex bg-slate-800 rounded-xl p-1 shadow-md mb-4 w-full">
            <button 
              onClick={() => handleModeChange(2)}
              className={`flex-1 py-2 rounded-lg font-bold text-xs transition-all ${mode === 2 ? 'bg-yellow-500 text-slate-900 shadow-md' : 'text-slate-300 hover:text-white'}`}
            >
              2 Joueurs
            </button>
            <button 
              onClick={() => handleModeChange(4)}
              className={`flex-1 py-2 rounded-lg font-bold text-xs transition-all ${mode === 4 ? 'bg-yellow-500 text-slate-900 shadow-md' : 'text-slate-300 hover:text-white'}`}
            >
              4 Joueurs
            </button>
          </div>

          {/* Boîte plus claire pour garantir la lecture du texte noir */}
          <div className={`p-5 pb-6 rounded-3xl shadow-2xl transition-all flex-1 border border-slate-300 ${isFinished ? 'bg-slate-300 opacity-90' : 'bg-slate-50'}`}>
            
            <h2 className="text-center font-black text-lg uppercase mb-5 border-b-2 border-slate-200 pb-3 flex flex-col items-center gap-1">
              <span className="text-slate-700 text-xs tracking-widest">Boîte d'enchères</span>
              {isFinished ? (
                <span className="text-yellow-800 bg-yellow-200 px-3 py-1 rounded-full text-xs mt-1 border border-yellow-400 shadow-sm">
                  Terminées
                </span>
              ) : (
                <span className="text-blue-50 bg-blue-600 px-3 py-1 rounded-full text-xs mt-1 shadow-md">
                  À toi : {activePlayerName}
                </span>
              )}
            </h2>
            
            <div className="grid grid-cols-5 gap-2">
              {SUITS.map(s => (
                <div key={s} style={{ color: suitColors[s] }} className="text-center font-black text-sm mb-1">{s}</div>
              ))}
              
              {LEVELS.map(lvl => SUITS.map(suit => {
                const blocked = isDisabled(lvl, suit);
                return (
                  <button
                    key={lvl + suit}
                    disabled={blocked}
                    onClick={() => setAuctionSequence([...auctionSequence, { lvl, suit }])}
                    style={{ 
                      color: blocked ? '#cbd5e1' : suitColors[suit]
                    }}
                    // Effet bouton 3D sympa
                    className={`h-[42px] rounded-lg font-black text-lg transition-all border ${blocked ? 'bg-slate-100 border-slate-200 shadow-none cursor-not-allowed' : 'bg-white border-slate-300 border-b-4 hover:border-slate-400 hover:bg-slate-50 active:border-b-0 active:translate-y-[4px]'}`}
                  >
                    {lvl}{suit}
                  </button>
                );
              }))}
            </div>

            <div className="grid grid-cols-3 gap-2 mt-5">
                <button 
                  disabled={isSpecialDisabled('XX')} 
                  onClick={() => setAuctionSequence([...auctionSequence, { lvl: '', suit: 'XX' }])}
                  className={`h-[48px] rounded-lg font-black text-lg transition-all border ${isSpecialDisabled('XX') ? 'bg-slate-100 text-slate-300 border-slate-200 cursor-not-allowed' : 'bg-blue-600 text-white border-blue-800 border-b-4 hover:bg-blue-700 active:border-b-0 active:translate-y-[4px]'}`}
                >XX</button>
                
                <button 
                  disabled={isFinished} 
                  onClick={() => setAuctionSequence([...auctionSequence, { lvl: '', suit: 'PASSE' }])}
                  className={`h-[48px] rounded-lg font-black text-lg transition-all border ${isFinished ? 'bg-slate-100 text-slate-300 border-slate-200 cursor-not-allowed' : 'bg-green-600 text-white border-green-800 border-b-4 hover:bg-green-700 active:border-b-0 active:translate-y-[4px]'}`}
                >PASSE</button>
                
                <button 
                  disabled={isSpecialDisabled('X')} 
                  onClick={() => setAuctionSequence([...auctionSequence, { lvl: '', suit: 'X' }])}
                  className={`h-[48px] rounded-lg font-black text-lg transition-all border ${isSpecialDisabled('X') ? 'bg-slate-100 text-slate-300 border-slate-200 cursor-not-allowed' : 'bg-red-600 text-white border-red-800 border-b-4 hover:bg-red-700 active:border-b-0 active:translate-y-[4px]'}`}
                >X</button>
            </div>
            
            <div className="flex gap-3 mt-8">
              <button 
                disabled={auctionSequence.length === 0}
                onClick={handleUndo} 
                className={`flex-1 py-2.5 rounded-xl font-black text-xs uppercase tracking-widest transition-all ${auctionSequence.length === 0 ? 'bg-slate-200 text-slate-400 cursor-not-allowed' : 'bg-slate-700 text-white hover:bg-slate-800 shadow-md active:scale-95'}`}
              >
                Annuler
              </button>
              
              <button 
                onClick={handleReset} 
                className="flex-1 py-2.5 rounded-xl font-black text-xs uppercase tracking-widest transition-all bg-red-600 text-white hover:bg-red-700 shadow-md active:scale-95"
              >
                Reset
              </button>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}

export default App;