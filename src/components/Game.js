import React, { useState, useCallback, useMemo } from 'react';
import Board from './Board';

const PLAYER_COLORS = ['#e74c3c', '#3498db', '#2ecc71', '#f39c12'];
const RESOURCES = ['wood', 'brick', 'sheep', 'wheat', 'ore'];
const RESOURCE_EMOJI = { wood: '🪵', brick: '🧱', sheep: '🐑', wheat: '🌾', ore: '⛏️' };

export default function Game({ gameState: game, playerId, emit, onLeave }) {
  const [action, setAction] = useState(null); // 'road'|'settlement'|'city'|'robber'|'trade'|'bankTrade'|'devCard'|'monopoly'|'yearOfPlenty'
  const [tradeOffer, setTradeOffer] = useState({ wood:0,brick:0,sheep:0,wheat:0,ore:0 });
  const [tradeRequest, setTradeRequest] = useState({ wood:0,brick:0,sheep:0,wheat:0,ore:0 });
  const [tradeTarget, setTradeTarget] = useState(null);
  const [discardAmounts, setDiscardAmounts] = useState({ wood:0,brick:0,sheep:0,wheat:0,ore:0 });
  const [monopolyRes, setMonopolyRes] = useState('wood');
  const [yopRes1, setYopRes1] = useState('wood');
  const [yopRes2, setYopRes2] = useState('wheat');
  const [bankGive, setBankGive] = useState('wood');
  const [bankReceive, setBankReceive] = useState('brick');
  const [error, setError] = useState(null);

  if (!game) return <div className="loading">Loading game...</div>;

  const isMyTurn = game.currentPlayer === playerId;
  const me = game.players[playerId];
  const isSetup = game.phase === 'setup';
  const isSetupMyTurn = isSetup && game.setupOrder[game.setupStep] === playerId;
  const mustDiscard = game.mustDiscard?.[playerId];
  const myDiscardTotal = Object.values(discardAmounts).reduce((a,b)=>a+b,0);

  const showError = (msg) => { setError(msg); setTimeout(() => setError(null), 3000); };

  const doEmit = (event, data) => {
    emit(event, data, (res) => {
      if (res?.error) showError(res.error);
      else setAction(null);
    });
  };

  // ── Compute valid placements ─────────────────────────────
  const validSettlementVertices = useMemo(() => {
    if (!game.vertices) return [];
    return game.vertices
      .filter(v => {
        if (v.building) return false;
        for (const adjId of (v.adjacentVertices || [])) {
          if (game.vertices[adjId].building) return false;
        }
        if (isSetup) return true;
        return v.adjacentEdges.some(eId => game.edges[eId].owner === playerId);
      })
      .map(v => v.id);
  }, [game.vertices, game.edges, playerId, isSetup]);

  const validCityVertices = useMemo(() => {
    if (!game.vertices) return [];
    return game.vertices
      .filter(v => v.owner === playerId && v.building === 'settlement')
      .map(v => v.id);
  }, [game.vertices, playerId]);

  const validRoadEdges = useMemo(() => {
    if (!game.edges) return [];
    return game.edges.filter(e => {
      if (e.owner !== null) return false;
      const v1 = game.vertices[e.v1];
      const v2 = game.vertices[e.v2];
      const v1ok = (v1.owner === playerId) || v1.adjacentEdges.some(eId => eId !== e.id && game.edges[eId].owner === playerId && !(v1.owner !== null && v1.owner !== playerId));
      const v2ok = (v2.owner === playerId) || v2.adjacentEdges.some(eId => eId !== e.id && game.edges[eId].owner === playerId && !(v2.owner !== null && v2.owner !== playerId));
      return v1ok || v2ok;
    }).map(e => e.id);
  }, [game.edges, game.vertices, playerId]);

  const robberTiles = useMemo(() => game.tiles.filter(t => t.id !== game.robberTile).map(t => t.id), [game.tiles, game.robberTile]);

  // ── Board interactions ───────────────────────────────────
  const handleVertexClick = useCallback((vId) => {
    if (isSetup && isSetupMyTurn && game.setupAction === 'settlement') {
      doEmit('placeSetupSettlement', { vertexId: vId });
    } else if (action === 'settlement') {
      doEmit('buildSettlement', { vertexId: vId });
    } else if (action === 'city') {
      doEmit('buildCity', { vertexId: vId });
    }
  }, [isSetup, isSetupMyTurn, game.setupAction, action]);

  const handleEdgeClick = useCallback((eId) => {
    if (isSetup && isSetupMyTurn && game.setupAction === 'road') {
      doEmit('placeSetupRoad', { edgeId: eId });
    } else if (action === 'road') {
      doEmit('buildRoad', { edgeId: eId });
    }
  }, [isSetup, isSetupMyTurn, game.setupAction, action]);

  const handleTileClick = useCallback((tId) => {
    if (action === 'robber' || game.robberPhase) {
      // Find opponents on this tile
      const tile = game.tiles[tId];
      const opponentsOnTile = game.players.filter(p => p.id !== playerId && tile.vertices.some(vId => {
        const v = game.vertices[vId];
        return v.owner === p.id && v.building;
      }));
      const stealFrom = opponentsOnTile.length === 1 ? opponentsOnTile[0].id : null;
      if (opponentsOnTile.length > 1) {
        // Could add a selection UI, for now pick first
        doEmit('moveRobber', { tileId: tId, stealFromPlayerId: opponentsOnTile[0].id });
      } else {
        doEmit('moveRobber', { tileId: tId, stealFromPlayerId: stealFrom });
      }
      setAction(null);
    }
  }, [action, game, playerId]);

  // ── Current highlight mode ───────────────────────────────
  let hlVertices = [], hlEdges = [], hlTiles = [];
  if ((isSetup && isSetupMyTurn && game.setupAction === 'settlement') || action === 'settlement') hlVertices = validSettlementVertices;
  if ((isSetup && isSetupMyTurn && game.setupAction === 'road') || action === 'road') hlEdges = validRoadEdges;
  if (action === 'city') hlVertices = validCityVertices;
  if (action === 'robber' || (game.robberPhase && isMyTurn)) hlTiles = robberTiles;

  // ── Canafford helpers ────────────────────────────────────
  const totalRes = (res) => Object.values(res).reduce((a,b)=>a+b,0);
  const canAffordRoad = me.resources.wood >= 1 && me.resources.brick >= 1;
  const canAffordSettlement = me.resources.wood >= 1 && me.resources.brick >= 1 && me.resources.sheep >= 1 && me.resources.wheat >= 1;
  const canAffordCity = me.resources.wheat >= 2 && me.resources.ore >= 3;
  const canAffordDev = me.resources.sheep >= 1 && me.resources.wheat >= 1 && me.resources.ore >= 1;

  const statusMsg = () => {
    if (game.phase === 'ended') return `🏆 ${game.players[game.winner].name} wins!`;
    if (mustDiscard) return `⚠️ You must discard ${mustDiscard} cards!`;
    if (game.mustDiscard && Object.keys(game.mustDiscard).length > 0 && !game.mustDiscard[playerId]) return `Waiting for players to discard...`;
    if (game.robberPhase && isMyTurn) return '🦹 Move the robber!';
    if (game.robberPhase && !isMyTurn) return `Waiting for ${game.players[game.currentPlayer].name} to move the robber...`;
    if (isSetup) {
      if (isSetupMyTurn) return `Place your ${game.setupAction}`;
      return `${game.players[game.setupOrder[game.setupStep]].name} is placing a ${game.setupAction}`;
    }
    if (!isMyTurn) return `${game.players[game.currentPlayer].name}'s turn`;
    if (game.diceRoll === null) return 'Roll the dice!';
    if (game.freeRoadsLeft > 0) return `Place ${game.freeRoadsLeft} free road(s)`;
    return 'Build, trade, or end turn';
  };

  return (
    <div className="game-layout">
      {/* Left panel */}
      <div className="left-panel">
        <div className="players-panel">
          {game.players.map((p, i) => (
            <div key={p.id} className={`player-card ${p.id === game.currentPlayer ? 'active' : ''} ${p.id === playerId ? 'me' : ''}`}>
              <div className="player-header">
                <span className="player-color-dot" style={{ background: PLAYER_COLORS[i] }} />
                <span className="player-name">{p.name}{p.id === playerId ? ' (you)' : ''}</span>
                <span className="player-points">⭐ {p.points}</span>
              </div>
              <div className="player-stats">
                <span title="Cards">🃏 {totalRes(p.resources)}</span>
                <span title="Dev cards">📜 {p.devCards.length}</span>
                <span title="Knights">⚔️ {p.knightsPlayed}</span>
                {p.longestRoad && <span title="Longest Road">🛣️</span>}
                {p.largestArmy && <span title="Largest Army">🏰</span>}
              </div>
              {p.id === playerId && (
                <div className="resources-row">
                  {RESOURCES.map(r => (
                    <span key={r} className="res-chip" title={r}>
                      {RESOURCE_EMOJI[r]} {p.resources[r] || 0}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="log-panel">
          <h4>Game Log</h4>
          <div className="log-entries">
            {[...game.log].reverse().slice(0, 20).map((entry, i) => (
              <div key={i} className="log-entry">{entry}</div>
            ))}
          </div>
        </div>
      </div>

      {/* Board */}
      <div className="board-area">
        <div className="status-bar">
          <span className="status-msg">{statusMsg()}</span>
          {game.diceRoll && <span className="dice-display">🎲 {game.diceRoll}</span>}
        </div>

        {error && <div className="error-toast in-game">{error}</div>}

        <Board
          game={game}
          playerId={playerId}
          onVertexClick={handleVertexClick}
          onEdgeClick={handleEdgeClick}
          onTileClick={handleTileClick}
          highlightVertices={hlVertices}
          highlightEdges={hlEdges}
          highlightTiles={hlTiles}
        />
      </div>

      {/* Right panel - actions */}
      <div className="right-panel">

        {/* Discard UI */}
        {mustDiscard && (
          <div className="action-box discard-box">
            <h4>⚠️ Discard {mustDiscard} cards</h4>
            <p>Selected: {myDiscardTotal}/{mustDiscard}</p>
            {RESOURCES.map(r => (
              <div key={r} className="res-row">
                <span>{RESOURCE_EMOJI[r]} {me.resources[r] || 0}</span>
                <div className="stepper">
                  <button onClick={() => setDiscardAmounts(d => ({ ...d, [r]: Math.max(0, d[r]-1) }))}>-</button>
                  <span>{discardAmounts[r]}</span>
                  <button onClick={() => setDiscardAmounts(d => ({ ...d, [r]: Math.min(me.resources[r]||0, d[r]+1) }))}>+</button>
                </div>
              </div>
            ))}
            <button
              className="btn-primary"
              disabled={myDiscardTotal !== mustDiscard}
              onClick={() => doEmit('discardResources', { resources: discardAmounts })}
            >
              Discard
            </button>
          </div>
        )}

        {/* Trade offer from others */}
        {game.tradeOffer && game.tradeOffer.from !== playerId && !mustDiscard && (
          <div className="action-box trade-box">
            <h4>Trade Offer from {game.players[game.tradeOffer.from].name}</h4>
            <p>They give: {Object.entries(game.tradeOffer.offer).filter(([,v])=>v>0).map(([r,v])=>`${v} ${RESOURCE_EMOJI[r]}`).join(', ')}</p>
            <p>They want: {Object.entries(game.tradeOffer.request).filter(([,v])=>v>0).map(([r,v])=>`${v} ${RESOURCE_EMOJI[r]}`).join(', ')}</p>
            <div className="btn-row">
              <button className="btn-primary" onClick={() => doEmit('acceptTrade', {})}>Accept</button>
              <button className="btn-ghost" onClick={() => doEmit('declineTrade', {})}>Decline</button>
            </div>
          </div>
        )}

        {/* My turn actions */}
        {isMyTurn && !isSetup && !mustDiscard && !game.robberPhase && game.phase !== 'ended' && (
          <div className="actions-panel">
            {game.diceRoll === null ? (
              <button className="btn-dice" onClick={() => doEmit('rollDice', {})}>
                🎲 Roll Dice
              </button>
            ) : (
              <>
                {/* Build actions */}
                <div className="action-group">
                  <h4>Build</h4>
                  <button
                    className={`btn-action ${action === 'road' ? 'active' : ''}`}
                    disabled={!canAffordRoad || me.roads === 0}
                    onClick={() => setAction(action === 'road' ? null : 'road')}
                    title="Wood + Brick"
                  >
                    🛣️ Road {!canAffordRoad && '(need 🪵🧱)'}
                  </button>
                  <button
                    className={`btn-action ${action === 'settlement' ? 'active' : ''}`}
                    disabled={!canAffordSettlement || me.settlements === 0}
                    onClick={() => setAction(action === 'settlement' ? null : 'settlement')}
                    title="Wood + Brick + Sheep + Wheat"
                  >
                    🏠 Settlement {!canAffordSettlement && '(need 🪵🧱🐑🌾)'}
                  </button>
                  <button
                    className={`btn-action ${action === 'city' ? 'active' : ''}`}
                    disabled={!canAffordCity || me.cities === 0}
                    onClick={() => setAction(action === 'city' ? null : 'city')}
                    title="2 Wheat + 3 Ore"
                  >
                    🏙️ City {!canAffordCity && '(need 🌾🌾⛏️⛏️⛏️)'}
                  </button>
                  <button
                    className="btn-action"
                    disabled={!canAffordDev || game.devCardDeck?.length === 0}
                    onClick={() => doEmit('buyDevCard', {})}
                    title="Sheep + Wheat + Ore"
                  >
                    📜 Dev Card {!canAffordDev && '(need 🐑🌾⛏️)'}
                  </button>
                </div>

                {/* Dev cards */}
                {me.devCards.filter(c => !c.newThisTurn && c.type !== 'victoryPoint').length > 0 && !me.usedDevCard && (
                  <div className="action-group">
                    <h4>Dev Cards</h4>
                    {me.devCards.filter(c => !c.newThisTurn).map((card, i) => (
                      <button key={i} className="btn-action"
                        onClick={() => {
                          if (card.type === 'knight') doEmit('playDevCard', { cardType: 'knight', params: {} });
                          else if (card.type === 'roadBuilding') doEmit('playDevCard', { cardType: 'roadBuilding', params: {} });
                          else if (card.type === 'monopoly') setAction('monopoly');
                          else if (card.type === 'yearOfPlenty') setAction('yearOfPlenty');
                        }}
                      >
                        {card.type === 'knight' ? '⚔️ Knight' :
                         card.type === 'roadBuilding' ? '🛣️ Road Building' :
                         card.type === 'monopoly' ? '💰 Monopoly' :
                         card.type === 'yearOfPlenty' ? '🎁 Year of Plenty' :
                         card.type === 'victoryPoint' ? '⭐ VP (auto)' : card.type}
                      </button>
                    ))}
                  </div>
                )}

                {/* Monopoly UI */}
                {action === 'monopoly' && (
                  <div className="action-box">
                    <h4>Monopoly - Choose Resource</h4>
                    <select value={monopolyRes} onChange={e => setMonopolyRes(e.target.value)} className="select">
                      {RESOURCES.map(r => <option key={r} value={r}>{RESOURCE_EMOJI[r]} {r}</option>)}
                    </select>
                    <button className="btn-primary" onClick={() => doEmit('playDevCard', { cardType: 'monopoly', params: { resource: monopolyRes } })}>Play</button>
                    <button className="btn-ghost" onClick={() => setAction(null)}>Cancel</button>
                  </div>
                )}

                {/* Year of Plenty UI */}
                {action === 'yearOfPlenty' && (
                  <div className="action-box">
                    <h4>Year of Plenty - Choose 2 Resources</h4>
                    <select value={yopRes1} onChange={e => setYopRes1(e.target.value)} className="select">
                      {RESOURCES.map(r => <option key={r} value={r}>{RESOURCE_EMOJI[r]} {r}</option>)}
                    </select>
                    <select value={yopRes2} onChange={e => setYopRes2(e.target.value)} className="select">
                      {RESOURCES.map(r => <option key={r} value={r}>{RESOURCE_EMOJI[r]} {r}</option>)}
                    </select>
                    <button className="btn-primary" onClick={() => doEmit('playDevCard', { cardType: 'yearOfPlenty', params: { resource1: yopRes1, resource2: yopRes2 } })}>Take Resources</button>
                    <button className="btn-ghost" onClick={() => setAction(null)}>Cancel</button>
                  </div>
                )}

                {/* Trade */}
                <div className="action-group">
                  <h4>Trade</h4>
                  <button className={`btn-action ${action === 'trade' ? 'active' : ''}`} onClick={() => setAction(action === 'trade' ? null : 'trade')}>
                    🤝 Player Trade
                  </button>
                  <button className={`btn-action ${action === 'bankTrade' ? 'active' : ''}`} onClick={() => setAction(action === 'bankTrade' ? null : 'bankTrade')}>
                    🏦 Bank Trade
                  </button>
                </div>

                {action === 'bankTrade' && (
                  <div className="action-box">
                    <h4>Bank Trade</h4>
                    <div className="trade-row">
                      <label>Give</label>
                      <select value={bankGive} onChange={e => setBankGive(e.target.value)} className="select">
                        {RESOURCES.map(r => <option key={r} value={r}>{RESOURCE_EMOJI[r]} {r} ({me.resources[r]||0})</option>)}
                      </select>
                    </div>
                    <div className="trade-row">
                      <label>Receive</label>
                      <select value={bankReceive} onChange={e => setBankReceive(e.target.value)} className="select">
                        {RESOURCES.map(r => <option key={r} value={r}>{RESOURCE_EMOJI[r]} {r}</option>)}
                      </select>
                    </div>
                    <button className="btn-primary" onClick={() => doEmit('bankTrade', { give: bankGive, receive: bankReceive })}>Trade</button>
                    <button className="btn-ghost" onClick={() => setAction(null)}>Cancel</button>
                  </div>
                )}

                {action === 'trade' && (
                  <div className="action-box">
                    <h4>Offer Trade</h4>
                    <p style={{fontSize:'12px',margin:'0 0 6px'}}>You give:</p>
                    {RESOURCES.map(r => (
                      <div key={r} className="res-row">
                        <span>{RESOURCE_EMOJI[r]}</span>
                        <div className="stepper">
                          <button onClick={() => setTradeOffer(d => ({ ...d, [r]: Math.max(0, d[r]-1) }))}>-</button>
                          <span>{tradeOffer[r]}</span>
                          <button onClick={() => setTradeOffer(d => ({ ...d, [r]: Math.min(me.resources[r]||0, d[r]+1) }))}>+</button>
                        </div>
                      </div>
                    ))}
                    <p style={{fontSize:'12px',margin:'6px 0'}}>You want:</p>
                    {RESOURCES.map(r => (
                      <div key={r} className="res-row">
                        <span>{RESOURCE_EMOJI[r]}</span>
                        <div className="stepper">
                          <button onClick={() => setTradeRequest(d => ({ ...d, [r]: Math.max(0, d[r]-1) }))}>-</button>
                          <span>{tradeRequest[r]}</span>
                          <button onClick={() => setTradeRequest(d => ({ ...d, [r]: d[r]+1 }))}>+</button>
                        </div>
                      </div>
                    ))}
                    <label style={{fontSize:'12px'}}>Target player (optional)</label>
                    <select value={tradeTarget ?? ''} onChange={e => setTradeTarget(e.target.value ? Number(e.target.value) : null)} className="select">
                      <option value="">Anyone</option>
                      {game.players.filter(p => p.id !== playerId).map(p => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                    <button className="btn-primary" onClick={() => doEmit('offerTrade', { offer: tradeOffer, request: tradeRequest, targetPlayerId: tradeTarget })}>
                      Send Offer
                    </button>
                    <button className="btn-ghost" onClick={() => setAction(null)}>Cancel</button>
                  </div>
                )}

                <button className="btn-end-turn" onClick={() => doEmit('endTurn', {})}>
                  End Turn ➡️
                </button>
              </>
            )}
          </div>
        )}

        {/* Robber phase */}
        {isMyTurn && game.robberPhase && !mustDiscard && (
          <div className="action-box">
            <p>🦹 Click a tile to place the robber</p>
          </div>
        )}

        {/* VP card display */}
        {me.devCards.filter(c => c.type === 'victoryPoint').length > 0 && (
          <div className="vp-cards">
            {me.devCards.filter(c => c.type === 'victoryPoint').map((_, i) => (
              <span key={i} className="vp-card">⭐ VP</span>
            ))}
          </div>
        )}

        <button className="btn-leave" onClick={onLeave}>Leave Game</button>
      </div>
    </div>
  );
}
