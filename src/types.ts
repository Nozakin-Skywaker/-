export interface Player {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  visibility: number; // 0 (completely invisible) to 1 (solid visible)
  isMoving: boolean;
  carryingItem: Item | null;
  facing: 'up' | 'down' | 'left' | 'right';
  footstepTimer: number;
}

export interface Item {
  id: string;
  type: 'snack' | 'drink' | 'bento';
  name: string;
  x: number;
  y: number;
  color: string;
  status: 'warehouse' | 'carried' | 'placed';
  targetShelfId?: string;
  width: number;
  height: number;
}

export interface Shelf {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  type: 'snack' | 'drink' | 'bento';
  name: string;
  color: string;
  isPlacementZone: boolean;
  maxSlots: number;
  filledSlots: number;
}

export interface CleaningSpot {
  id: string;
  x: number;
  y: number;
  type: 'puddle' | 'dust';
  progress: number; // 0 to 100 (100 is fully cleaned)
  size: number;
}

export interface GameNPC {
  id: string;
  x: number;
  y: number;
  angle: number; // facing angle in radians
  speed: number;
  fovAngle: number; // total opening angle of cone in radians
  fovRange: number; // visual range
  patrolPath: { x: number; y: number; wait?: number }[];
  pathIndex: number;
  state: 'patrol' | 'investigate' | 'alert' | 'idle';
  targetX: number;
  targetY: number;
  waitTimer: number;
  alertLevel: number; // 0 to 100 threshold
  mutterText: string;
  mutterTimer: number;
  category: 'manager' | 'customer';
  headTurnOffset?: number; 
  isReversing?: boolean;
}

export interface Footprint {
  id: string;
  x: number;
  y: number;
  opacity: number;
  angle: number;
  life: number; // starting opacity/life
}

export interface Particle {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  alpha: number;
  life: number; // in frames
}

export interface FloatText {
  id: string;
  x: number;
  y: number;
  text: string;
  color: string;
  size: number;
  life: number;
}

export interface ShiftConfig {
  day: number;
  title: string;
  shiftDuration: number; // seconds
  quotaItems: number; // items needed to restock
  quotaCleaning: number; // garbage to clean
  basePayment: number; // ¥ base salary
  managerSpeed: number;
  managerCount: number;
  mutterChance: number;
  customerCount: number;
  camerasEnabled: boolean;
}

export interface SecurityCamera {
  id: string;
  x: number;
  y: number;
  angle: number;
  sweepStart: number;
  sweepEnd: number;
  sweepSpeed: number;
  direction: 1 | -1;
  fovRange: number;
  fovAngle: number;
  isTriggered: boolean;
}
