import React, { useState } from 'react';

export default function Lobby({ roomId, playerId, roomState, onCreateRoom, onJoinRoom, onStartGame }) {
  const [name, setName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [view, setView] = useState('home'); // home | create | join | waiting

  const handleCreate = () => {
    if (!name.trim()) return;
    onCreateRoom(name.trim());
    setView('waiting');
  };

  const handleJoin = () => {
    if (!name.trim() || !joinCode.trim()) return;
    onJoinRoom(name.trim(), joinCode.trim());
    setView('waiting');
  };

  if (view === 'waiting' && roomState) {
    const isHost = playerId === 0;
    return (
      <div className="lobby-screen">
        <div className="lobby-card">
          <div className="lobby-logo">🏝️</div>
          <h1 className="lobby-title">CATAN</h1>
          <div className="room-code-display">
            <span className="room-label">Room Code</span>
            <span className="room-code">{roomState.id}</span>
            <button className="copy-btn" onClick={() => navigator.clipboard.writeText(roomState.id)}>Copy</button>
          </div>
          <p className="share-hint">Share this code with friends to join</p>

          <div className="players-list">
            <h3>Players ({roomState.players.length}/4)</h3>
            {roomState.players.map((p, i) => (
              <div key={p.id} className="player-row">
                <span className="player-dot" style={{ background: ['#e74c3c','#3498db','#2ecc71','#f39c12'][i] }} />
                <span>{p.name}</span>
                {i === 0 && <span className="host-tag">Host</span>}
              </div>
            ))}
          </div>

          {isHost ? (
            <button
              className="start-btn"
              onClick={onStartGame}
              disabled={roomState.players.length < 2}
            >
              {roomState.players.length < 2 ? 'Waiting for players...' : 'Start Game'}
            </button>
          ) : (
            <p className="waiting-text">Waiting for host to start...</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="lobby-screen">
      <div className="lobby-card">
        <div className="lobby-logo">🏝️</div>
        <h1 className="lobby-title">CATAN</h1>
        <p className="lobby-subtitle">Multiplayer — Real-time</p>

        {view === 'home' && (
          <div className="home-buttons">
            <button className="btn-primary" onClick={() => setView('create')}>Create Game</button>
            <button className="btn-secondary" onClick={() => setView('join')}>Join Game</button>
          </div>
        )}

        {view === 'create' && (
          <div className="form-group">
            <label>Your Name</label>
            <input
              className="input"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="Enter your name"
              onKeyDown={e => e.key === 'Enter' && handleCreate()}
              autoFocus
            />
            <button className="btn-primary" onClick={handleCreate}>Create Room</button>
            <button className="btn-ghost" onClick={() => setView('home')}>Back</button>
          </div>
        )}

        {view === 'join' && (
          <div className="form-group">
            <label>Your Name</label>
            <input
              className="input"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="Enter your name"
              autoFocus
            />
            <label>Room Code</label>
            <input
              className="input code-input"
              value={joinCode}
              onChange={e => setJoinCode(e.target.value.toUpperCase())}
              placeholder="e.g. AB12CD"
              maxLength={6}
              onKeyDown={e => e.key === 'Enter' && handleJoin()}
            />
            <button className="btn-primary" onClick={handleJoin}>Join Room</button>
            <button className="btn-ghost" onClick={() => setView('home')}>Back</button>
          </div>
        )}
      </div>
    </div>
  );
}
