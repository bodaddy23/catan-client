import React, { useMemo, useState } from 'react';

const TILE_COLORS = {
  wood: '#228B22',
  brick: '#CC4125',
  sheep: '#90EE90',
  wheat: '#FFD700',
  ore: '#708090',
  desert: '#F4A460',
};

const TILE_EMOJI = {
  wood: '🌲',
  brick: '🧱',
  sheep: '🐑',
  wheat: '🌾',
  ore: '⛏️',
  desert: '🏜️',
};

const PLAYER_COLORS = ['#e74c3c', '#3498db', '#2ecc71', '#f39c12'];

const HEX_SIZE = 52;

function hexToPixel(q, r) {
  const x = HEX_SIZE * (3 / 2 * q);
  const y = HEX_SIZE * (Math.sqrt(3) / 2 * q + Math.sqrt(3) * r);
  return { x, y };
}

function hexCorners(cx, cy, size) {
  return Array.from({ length: 6 }, (_, i) => {
    const angle = (Math.PI / 180) * (60 * i);
    return [cx + size * Math.cos(angle), cy + size * Math.sin(angle)];
  });
}

function pointsStr(corners) {
  return corners.map(([x, y]) => `${x},${y}`).join(' ');
}

export default function Board({ game, playerId, onVertexClick, onEdgeClick, onTileClick, highlightVertices, highlightEdges, highlightTiles }) {
  const { tiles, vertices, edges, robberTile } = game;

  const CENTER_X = 300;
  const CENTER_Y = 280;

  const tilePositions = useMemo(() => tiles.map(tile => {
    const { x, y } = hexToPixel(tile.q, tile.r);
    return { ...tile, cx: CENTER_X + x, cy: CENTER_Y + y };
  }), [tiles]);

  const vertexPositions = useMemo(() => vertices.map(v => ({
    ...v,
    px: CENTER_X + v.x * HEX_SIZE,
    py: CENTER_Y + v.y * HEX_SIZE,
  })), [vertices]);

  const edgePositions = useMemo(() => edges.map(e => {
    const v1 = vertexPositions[e.v1];
    const v2 = vertexPositions[e.v2];
    return { ...e, mx: (v1.px + v2.px) / 2, my: (v1.py + v2.py) / 2, v1, v2 };
  }), [edges, vertexPositions]);

  return (
    <svg
      viewBox="0 0 600 560"
      style={{ width: '100%', maxWidth: 600, display: 'block' }}
    >
      {/* Ocean background */}
      <rect width="600" height="560" fill="#1a6fa8" rx="12" />

      {/* Tiles */}
      {tilePositions.map(tile => {
        const corners = hexCorners(tile.cx, tile.cy, HEX_SIZE - 1);
        const isRobber = tile.id === robberTile;
        const isHighlighted = highlightTiles?.includes(tile.id);
        return (
          <g key={tile.id} onClick={() => onTileClick?.(tile.id)} style={{ cursor: onTileClick ? 'pointer' : 'default' }}>
            <polygon
              points={pointsStr(corners)}
              fill={TILE_COLORS[tile.type]}
              stroke={isHighlighted ? '#ffff00' : '#1a6fa8'}
              strokeWidth={isHighlighted ? 3 : 1.5}
              opacity={0.95}
            />
            <text x={tile.cx} y={tile.cy - 10} textAnchor="middle" fontSize={20} style={{ userSelect: 'none' }}>
              {TILE_EMOJI[tile.type]}
            </text>
            {tile.number && (
              <g>
                <circle cx={tile.cx} cy={tile.cy + 12} r={14} fill="white" stroke="#ccc" strokeWidth={1} />
                <text
                  x={tile.cx} y={tile.cy + 17}
                  textAnchor="middle"
                  fontSize={13}
                  fontWeight="bold"
                  fill={tile.number === 6 || tile.number === 8 ? '#c0392b' : '#2c3e50'}
                  style={{ userSelect: 'none' }}
                >
                  {tile.number}
                </text>
              </g>
            )}
            {isRobber && (
              <text x={tile.cx} y={tile.cy - 28} textAnchor="middle" fontSize={20} style={{ userSelect: 'none' }}>
                🦹
              </text>
            )}
          </g>
        );
      })}

      {/* Edges (roads) */}
      {edgePositions.map(edge => {
        const canPlace = highlightEdges?.includes(edge.id);
        const hasRoad = edge.owner !== null;
        return (
          <g key={edge.id} onClick={() => canPlace && onEdgeClick?.(edge.id)} style={{ cursor: canPlace ? 'pointer' : 'default' }}>
            <line
              x1={edge.v1.px} y1={edge.v1.py}
              x2={edge.v2.px} y2={edge.v2.py}
              stroke={hasRoad ? PLAYER_COLORS[edge.owner] : (canPlace ? 'rgba(255,255,100,0.7)' : 'transparent')}
              strokeWidth={hasRoad ? 5 : (canPlace ? 4 : 8)}
              strokeLinecap="round"
            />
            {canPlace && !hasRoad && (
              <line
                x1={edge.v1.px} y1={edge.v1.py}
                x2={edge.v2.px} y2={edge.v2.py}
                stroke="rgba(255,255,0,0.4)"
                strokeWidth={8}
                strokeLinecap="round"
              />
            )}
          </g>
        );
      })}

      {/* Vertices (settlements/cities) */}
      {vertexPositions.map(vertex => {
        const canPlace = highlightVertices?.includes(vertex.id);
        const hasBuilding = vertex.building;
        const color = vertex.owner !== null ? PLAYER_COLORS[vertex.owner] : '#fff';

        return (
          <g key={vertex.id} onClick={() => canPlace && onVertexClick?.(vertex.id)} style={{ cursor: canPlace ? 'pointer' : 'default' }}>
            {canPlace && !hasBuilding && (
              <circle cx={vertex.px} cy={vertex.py} r={9} fill="rgba(255,255,0,0.6)" stroke="yellow" strokeWidth={2} />
            )}
            {hasBuilding === 'settlement' && (
              <>
                <rect x={vertex.px - 8} y={vertex.py - 10} width={16} height={12} fill={color} stroke="#fff" strokeWidth={1.5} rx={2} />
                <polygon points={`${vertex.px},${vertex.py - 16} ${vertex.px - 9},${vertex.py - 10} ${vertex.px + 9},${vertex.py - 10}`} fill={color} stroke="#fff" strokeWidth={1.5} />
              </>
            )}
            {hasBuilding === 'city' && (
              <>
                <rect x={vertex.px - 10} y={vertex.py - 10} width={20} height={14} fill={color} stroke="#fff" strokeWidth={1.5} rx={2} />
                <rect x={vertex.px - 4} y={vertex.py - 17} width={10} height={8} fill={color} stroke="#fff" strokeWidth={1.5} rx={1} />
                <text x={vertex.px} y={vertex.py + 2} textAnchor="middle" fontSize={8} fill="white" fontWeight="bold" style={{ userSelect: 'none' }}>C</text>
              </>
            )}
          </g>
        );
      })}
    </svg>
  );
}
