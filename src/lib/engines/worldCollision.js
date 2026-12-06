const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

function obstacleEnabled(obstacle) {
  if (!obstacle || obstacle.enabled === false) return false;
  if (typeof obstacle.isEnabled === 'function' && !obstacle.isEnabled()) return false;
  if (obstacle.source?.userData?.available === false || obstacle.source?.visible === false) return false;
  return true;
}

function obstacleBlocksHeight(obstacle, footY) {
  const height = Number(obstacle.height);
  if (!Number.isFinite(height)) return true;
  const baseY = Number.isFinite(Number(obstacle.y)) ? Number(obstacle.y) : -Infinity;
  return Number(footY) <= baseY + height - 0.04;
}

function pointSegmentDistanceSquared(x, z, obstacle) {
  const dx = obstacle.x2 - obstacle.x1;
  const dz = obstacle.z2 - obstacle.z1;
  const lengthSquared = dx * dx + dz * dz;
  const projection = lengthSquared > 1e-10
    ? clamp(((x - obstacle.x1) * dx + (z - obstacle.z1) * dz) / lengthSquared, 0, 1)
    : 0;
  const closestX = obstacle.x1 + projection * dx;
  const closestZ = obstacle.z1 + projection * dz;
  return (x - closestX) ** 2 + (z - closestZ) ** 2;
}

function penetrationScore(x, z, obstacles, { radius = 0.38, footY = 0 } = {}) {
  let score = 0;
  for (const obstacle of obstacles) {
    if (!obstacleEnabled(obstacle) || !obstacleBlocksHeight(obstacle, footY)) continue;
    const clearance = Math.max(0, Number(obstacle.radius) || 0) + Math.max(0, Number(radius) || 0);
    const distanceSquared = obstacle.type === 'segment'
      ? pointSegmentDistanceSquared(x, z, obstacle)
      : (x - obstacle.x) ** 2 + (z - obstacle.z) ** 2;
    const penetration = clearance - Math.sqrt(distanceSquared);
    if (penetration > 0) score += penetration * penetration;
  }
  return score;
}

export function isPositionBlocked(x, z, obstacles = [], { radius = 0.38, footY = 0 } = {}) {
  for (const obstacle of obstacles) {
    if (!obstacleEnabled(obstacle) || !obstacleBlocksHeight(obstacle, footY)) continue;
    const clearance = Math.max(0, Number(obstacle.radius) || 0) + Math.max(0, Number(radius) || 0);
    const distanceSquared = obstacle.type === 'segment'
      ? pointSegmentDistanceSquared(x, z, obstacle)
      : (x - obstacle.x) ** 2 + (z - obstacle.z) ** 2;
    if (distanceSquared < clearance * clearance) return true;
  }
  return false;
}

/**
 * Move a ground actor against circular trunks/boulders and line-segment walls.
 * Sub-stepping prevents fast movement from tunnelling through narrow obstacles;
 * resolving X then Z leaves a usable slide along their edges.
 */
export function moveCircleWithObstacles(position, dx, dz, obstacles = [], {
  radius = 0.38,
  footY = 0,
  worldHalf = Infinity,
  maxSubstep = 0.16
} = {}) {
  const startX = Number(position?.x) || 0;
  const startZ = Number(position?.z) || 0;
  const moveX = Number(dx) || 0;
  const moveZ = Number(dz) || 0;
  const distance = Math.max(Math.abs(moveX), Math.abs(moveZ));
  const steps = Math.max(1, Math.ceil(distance / Math.max(0.04, maxSubstep)));
  const stepX = moveX / steps;
  const stepZ = moveZ / steps;
  let x = startX;
  let z = startZ;
  let blockedX = false;
  let blockedZ = false;
  const extent = Math.max(0, Number(radius) || 0);
  const localObstacles = (obstacles || []).filter((obstacle) => {
    if (!obstacle) return false;
    const clearance = extent + Math.max(0, Number(obstacle.radius) || 0);
    const bounds = obstacle.type === 'segment'
      ? { minX: Math.min(obstacle.x1, obstacle.x2) - clearance, maxX: Math.max(obstacle.x1, obstacle.x2) + clearance,
        minZ: Math.min(obstacle.z1, obstacle.z2) - clearance, maxZ: Math.max(obstacle.z1, obstacle.z2) + clearance }
      : { minX: obstacle.x - clearance, maxX: obstacle.x + clearance, minZ: obstacle.z - clearance, maxZ: obstacle.z + clearance };
    return bounds.maxX >= Math.min(startX, startX + moveX) && bounds.minX <= Math.max(startX, startX + moveX)
      && bounds.maxZ >= Math.min(startZ, startZ + moveZ) && bounds.minZ <= Math.max(startZ, startZ + moveZ);
  });

  const collisionOptions = { radius, footY };
  const canOccupyOrEscape = (candidateX, candidateZ, currentX, currentZ) => {
    if (!isPositionBlocked(candidateX, candidateZ, localObstacles, collisionOptions)) return true;
    const currentPenetration = penetrationScore(currentX, currentZ, localObstacles, collisionOptions);
    return currentPenetration > 0
      && penetrationScore(candidateX, candidateZ, localObstacles, collisionOptions) < currentPenetration - 1e-8;
  };

  for (let step = 0; step < steps; step += 1) {
    const candidateX = clamp(x + stepX, -worldHalf, worldHalf);
    if (candidateX !== x && canOccupyOrEscape(candidateX, z, x, z)) x = candidateX;
    else if (candidateX !== x || stepX !== 0) blockedX = true;

    const candidateZ = clamp(z + stepZ, -worldHalf, worldHalf);
    if (candidateZ !== z && canOccupyOrEscape(x, candidateZ, x, z)) z = candidateZ;
    else if (candidateZ !== z || stepZ !== 0) blockedZ = true;
  }

  return {
    x,
    z,
    dx: x - startX,
    dz: z - startZ,
    blockedX,
    blockedZ
  };
}

/** Find an eight-way grid route around the same ground colliders used by movement. */
export function findWalkablePath(start, end, obstacles = [], {
  radius = 0.32,
  footY = 0,
  footYAt = null,
  canWalkAt = null,
  cellSize = 0.45,
  padding = 5,
  snapRadius = 2,
  maxSearchNodes = 12000
} = {}) {
  if (![start?.x, start?.z, end?.x, end?.z].every(Number.isFinite)) return null;
  const cell = clamp(Number(cellSize) || 0.45, 0.2, 1);
  const margin = Math.max(cell * 2, Number(padding) || 0);
  const minX = Math.min(start.x, end.x) - margin;
  const minZ = Math.min(start.z, end.z) - margin;
  const maxX = Math.max(start.x, end.x) + margin;
  const maxZ = Math.max(start.z, end.z) + margin;
  const columns = Math.ceil((maxX - minX) / cell) + 1;
  const rows = Math.ceil((maxZ - minZ) / cell) + 1;
  const cellCount = columns * rows;
  if (cellCount > 120000) return null;
  const localObstacles = obstacles.filter((obstacle) => {
    if (!obstacle) return false;
    const extent = Math.max(0, Number(obstacle.radius) || 0) + radius;
    const bounds = obstacle.type === 'segment'
      ? {
        minX: Math.min(obstacle.x1, obstacle.x2) - extent,
        maxX: Math.max(obstacle.x1, obstacle.x2) + extent,
        minZ: Math.min(obstacle.z1, obstacle.z2) - extent,
        maxZ: Math.max(obstacle.z1, obstacle.z2) + extent
      }
      : { minX: obstacle.x - extent, maxX: obstacle.x + extent, minZ: obstacle.z - extent, maxZ: obstacle.z + extent };
    return bounds.maxX >= minX && bounds.minX <= maxX && bounds.maxZ >= minZ && bounds.minZ <= maxZ;
  });

  const positionAt = (column, row) => ({ x: minX + column * cell, z: minZ + row * cell });
  const toId = (column, row) => row * columns + column;
  const coordinates = (id) => ({ column: id % columns, row: Math.floor(id / columns) });
  const walkability = new Uint8Array(cellCount);
  const isWalkable = (x, z) => {
    if (typeof canWalkAt === 'function' && !canWalkAt(x, z)) return false;
    const height = typeof footYAt === 'function' ? Number(footYAt(x, z)) : Number(footY);
    return Number.isFinite(height) && !isPositionBlocked(x, z, localObstacles, { radius, footY: height });
  };
  const isWalkableCell = (column, row) => {
    if (column < 0 || row < 0 || column >= columns || row >= rows) return false;
    const id = toId(column, row);
    if (walkability[id] === 0) {
      const point = positionAt(column, row);
      walkability[id] = isWalkable(point.x, point.z) ? 1 : 2;
    }
    return walkability[id] === 1;
  };
  const nearestWalkableCell = (point) => {
    const centerColumn = clamp(Math.round((point.x - minX) / cell), 0, columns - 1);
    const centerRow = clamp(Math.round((point.z - minZ) / cell), 0, rows - 1);
    const maxRing = Math.ceil(Math.max(0, Number(snapRadius) || 0) / cell);
    for (let ring = 0; ring <= maxRing; ring += 1) {
      let closest = null;
      let closestDistance = Infinity;
      for (let column = centerColumn - ring; column <= centerColumn + ring; column += 1) {
        for (let row = centerRow - ring; row <= centerRow + ring; row += 1) {
          if (Math.max(Math.abs(column - centerColumn), Math.abs(row - centerRow)) !== ring || !isWalkableCell(column, row)) continue;
          const pointAtCell = positionAt(column, row);
          const distance = Math.hypot(pointAtCell.x - point.x, pointAtCell.z - point.z);
          if (distance < closestDistance) {
            closest = toId(column, row);
            closestDistance = distance;
          }
        }
      }
      if (closest !== null) return closest;
    }
    return null;
  };
  if (!isWalkable(end.x, end.z)) return null;
  const startId = nearestWalkableCell(start);
  const endId = nearestWalkableCell(end);
  if (startId === null || endId === null) return null;
  if (startId === endId) return [{ x: start.x, z: start.z }, { x: end.x, z: end.z }];

  const gScore = new Float64Array(cellCount);
  gScore.fill(Infinity);
  const cameFrom = new Int32Array(cellCount);
  cameFrom.fill(-1);
  const closed = new Uint8Array(cellCount);
  const heap = [];
  const push = (node) => {
    let index = heap.length;
    heap.push(node);
    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      if (heap[parent].score <= node.score) break;
      heap[index] = heap[parent];
      index = parent;
    }
    heap[index] = node;
  };
  const pop = () => {
    const first = heap[0];
    const last = heap.pop();
    if (heap.length && last) {
      let index = 0;
      while (true) {
        const left = index * 2 + 1;
        const right = left + 1;
        if (left >= heap.length) break;
        const child = right < heap.length && heap[right].score < heap[left].score ? right : left;
        if (heap[child].score >= last.score) break;
        heap[index] = heap[child];
        index = child;
      }
      heap[index] = last;
    }
    return first;
  };
  const endCell = coordinates(endId);
  const endPoint = positionAt(endCell.column, endCell.row);
  const heuristic = (x, z) => Math.hypot(x - endPoint.x, z - endPoint.z);
  gScore[startId] = 0;
  const startCell = coordinates(startId);
  const startPoint = positionAt(startCell.column, startCell.row);
  push({ id: startId, score: heuristic(startPoint.x, startPoint.z) });
  const directions = [
    [-1, 0, 1], [1, 0, 1], [0, -1, 1], [0, 1, 1],
    [-1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [1, 1, Math.SQRT2]
  ];
  let visited = 0;
  while (heap.length && visited < Math.max(1, Number(maxSearchNodes) || 12000)) {
    const current = pop();
    if (closed[current.id]) continue;
    if (current.id === endId) break;
    closed[current.id] = 1;
    visited += 1;
    const { column, row } = coordinates(current.id);
    for (const [dx, dz, cost] of directions) {
      const nextColumn = column + dx;
      const nextRow = row + dz;
      if (!isWalkableCell(nextColumn, nextRow)) continue;
      if (dx && dz && (!isWalkableCell(column + dx, row) || !isWalkableCell(column, row + dz))) continue;
      const from = positionAt(column, row);
      const to = positionAt(nextColumn, nextRow);
      let edgeIsWalkable = true;
      for (const t of [0.25, 0.5, 0.75]) {
        if (isWalkable(from.x + (to.x - from.x) * t, from.z + (to.z - from.z) * t)) continue;
        edgeIsWalkable = false;
        break;
      }
      if (!edgeIsWalkable) continue;
      const nextId = toId(nextColumn, nextRow);
      if (closed[nextId]) continue;
      const tentative = gScore[current.id] + cost * cell;
      if (tentative >= gScore[nextId]) continue;
      cameFrom[nextId] = current.id;
      gScore[nextId] = tentative;
      const point = positionAt(nextColumn, nextRow);
      push({ id: nextId, score: tentative + heuristic(point.x, point.z) });
    }
  }
  if (cameFrom[endId] < 0) return null;

  const ids = [];
  for (let id = endId; id !== -1; id = cameFrom[id]) {
    ids.push(id);
    if (id === startId) break;
  }
  if (ids.at(-1) !== startId) return null;
  ids.reverse();
  const path = ids.map((id) => {
    const { column, row } = coordinates(id);
    return positionAt(column, row);
  });
  path[0] = { x: start.x, z: start.z };
  const last = path.at(-1);
  if (Math.hypot(last.x - end.x, last.z - end.z) > 0.05) path.push({ x: end.x, z: end.z });
  else path[path.length - 1] = { x: end.x, z: end.z };
  return path;
}
