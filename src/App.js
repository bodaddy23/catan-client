import React, { useState, useEffect, useCallback } from 'react';
import { io } from 'socket.io-client';
import Lobby from './components/Lobby';
import Game from './components/Game';
import './App.css';

const SERVER_URL = process.env.REACT_APP_SERVER_URL || 'http://localhost:3001';

let socket;

function getSocket() {
  if (!socket || socket.disconnected) {
    socket = io(SERVER_URL, { autoConnect: false });
  }
  return socket;
}

export default function App() {
  const [screen, setScreen] = useState('lobby'); // lobby | game
  const [roomId, setRoomId] = useState(null);
  const [playerId, setPlayerId] = useState(null);
  const [playerName, setPlayerName] = useState('');
  const [gameState, setGameState] = useState(null);
  const [roomState, setRoomState] = useState(null);
  const [error, setError] = useState(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const s = getSocket();
    s.connect();

    s.on('connect', () => setConnected(true));
    s.on('disconnect', () => setConnected(false));

    s.on('roomUpdate', (room) => setRoomState(room));
    s.on('gameStarted', (game) => {
      setGameState(game);
      setScreen('game');
    });
    s.on('gameState', (game) => setGameState(game));
    s.on('playerDisconnected', ({ playerName }) => {
      setError(`${playerName} disconnected`);
      setTimeout(() => setError(null), 3000);
    });

    // Try to rejoin saved session
    const saved = localStorage.getItem('catanSession');
    if (saved) {
      try {
        const { roomId, playerId, playerName } = JSON.parse(saved);
        setPlayerName(playerName);
        s.emit('rejoinRoom', { roomId, playerId, playerName }, (res) => {
          if (res.error) {
            localStorage.removeItem('catanSession');
          } else {
            setRoomId(roomId);
            setPlayerId(playerId);
            if (res.game) {
              setGameState(res.game);
              setScreen('game');
            }
          }
        });
      } catch {}
    }

    return () => {
      s.off('connect');
      s.off('disconnect');
      s.off('roomUpdate');
      s.off('gameStarted');
      s.off('gameState');
      s.off('playerDisconnected');
    };
  }, []);

  const saveSession = useCallback((rId, pId, pName) => {
    localStorage.setItem('catanSession', JSON.stringify({ roomId: rId, playerId: pId, playerName: pName }));
  }, []);

  const createRoom = useCallback((name) => {
    setPlayerName(name);
    getSocket().emit('createRoom', { playerName: name }, (res) => {
      if (res.error) { setError(res.error); return; }
      setRoomId(res.roomId);
      setPlayerId(res.playerId);
      saveSession(res.roomId, res.playerId, name);
    });
  }, [saveSession]);

  const joinRoom = useCallback((name, room) => {
    setPlayerName(name);
    getSocket().emit('joinRoom', { playerName: name, roomId: room.toUpperCase() }, (res) => {
      if (res.error) { setError(res.error); return; }
      setRoomId(res.roomId);
      setPlayerId(res.playerId);
      saveSession(res.roomId, res.playerId, name);
    });
  }, [saveSession]);

  const startGame = useCallback(() => {
    getSocket().emit('startGame', {}, (res) => {
      if (res?.error) setError(res.error);
    });
  }, []);

  const emit = useCallback((event, data, cb) => {
    getSocket().emit(event, data, cb);
  }, []);

  const leaveGame = useCallback(() => {
    localStorage.removeItem('catanSession');
    setScreen('lobby');
    setRoomId(null);
    setPlayerId(null);
    setGameState(null);
    setRoomState(null);
    getSocket().disconnect();
    socket = null;
    getSocket().connect();
  }, []);

  return (
    <div className="app">
      {error && <div className="error-toast">{error}</div>}
      {!connected && <div className="connecting-banner">Connecting to server...</div>}

      {screen === 'lobby' ? (
        <Lobby
          roomId={roomId}
          playerId={playerId}
          roomState={roomState}
          onCreateRoom={createRoom}
          onJoinRoom={joinRoom}
          onStartGame={startGame}
        />
      ) : (
        <Game
          gameState={gameState}
          playerId={playerId}
          emit={emit}
          onLeave={leaveGame}
        />
      )}
    </div>
  );
}
