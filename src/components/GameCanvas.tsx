import React, { useEffect, useRef, useState } from 'react';
import { Player, Item, Shelf, CleaningSpot, GameNPC, Footprint, Particle, FloatText, ShiftConfig, SecurityCamera } from '../types';
import { sound } from '../utils/sound';
import { Sparkles, Trash2, ShieldAlert, CheckCircle, Flame, Eye, Sparkle, RefreshCw } from 'lucide-react';

interface GameCanvasProps {
  shift: ShiftConfig;
  gameStatus: 'intro' | 'playing' | 'day_clear' | 'day_failed' | 'victory';
  onDayCompleted: (earnedSalary: number, finalScore: number) => void;
  onDayFailed: () => void;
  isMuted: boolean;
  onToggleMute: () => void;
  dayScore: number;
  setDayScore: React.Dispatch<React.SetStateAction<number>>;
}

const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 500;

export default function GameCanvas({
  shift,
  gameStatus,
  onDayCompleted,
  onDayFailed,
  isMuted,
  onToggleMute,
  dayScore,
  setDayScore,
}: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // --- Game State Refs (avoid stale closure issues in the main loop) ---
  const stateRef = useRef<{
    player: Player;
    items: Item[];
    shelves: Shelf[];
    cleaningSpots: CleaningSpot[];
    npcs: GameNPC[];
    cameras: SecurityCamera[];
    footprints: Footprint[];
    particles: Particle[];
    floatingTexts: FloatText[];
    alertLevel: number; // General alert gauge for UI (0-100)
    earnings: number;
    tasksCompleted: number;
    cleaningCompleted: number;
    timeRemaining: number;
    keysPressed: { [key: string]: boolean };
    wetFootstepCounter: number; // how many dirty steps left to paint
    lastTime: number;
    caughtCount: number;
    // Additional tension-inducing obstacles & dynamic systems
    creakyFloors: Array<{ id: string; x: number; y: number; width: number; height: number; triggeredCooldown: number; }>;
    canTowers: Array<{ id: string; x: number; y: number; radius: number; isKnockedOver: boolean; }>;
    autoDoor: { x: number; y: number; width: number; height: number; isOpen: boolean; openTimer: number; soundCooldown: number; };
  }>({
    player: {
      x: 60,
      y: 450, // Starts in the safe breakroom
      vx: 0,
      vy: 0,
      radius: 14,
      visibility: 0.1,
      isMoving: false,
      carryingItem: null,
      facing: 'up',
      footstepTimer: 0,
    },
    items: [],
    shelves: [],
    cleaningSpots: [],
    npcs: [],
    cameras: [],
    footprints: [],
    particles: [],
    floatingTexts: [],
    alertLevel: 0,
    earnings: 0,
    tasksCompleted: 0,
    cleaningCompleted: 0,
    timeRemaining: shift.shiftDuration,
    keysPressed: {},
    wetFootstepCounter: 0,
    lastTime: 0,
    caughtCount: 0,
    creakyFloors: [],
    canTowers: [],
    autoDoor: { x: 480, y: 485, width: 80, height: 15, isOpen: false, openTimer: 0, soundCooldown: 0 },
  });

  const [uiState, setUiState] = useState({
    time: shift.shiftDuration,
    quotaItems: shift.quotaItems,
    quotaCleaning: shift.quotaCleaning,
    stockedCount: 0,
    cleanedCount: 0,
    earnings: 0,
    isSpottedWarning: false,
    managerSuspicion: 0,
    carryingName: '' as string | null,
    isSucceeding: false,
  });

  // Map elements definition (coordinates and bounding boxes)
  const MAP_ZONES = {
    warehouse: { x: 0, y: 0, w: 160, h: 200, label: '倉庫 (倉庫エリア)' },
    breakroom: { x: 0, y: 380, w: 160, h: 120, label: '休憩室' }
  };

  // Static shelf positions and sizes with a labyrinth layout setting higher tension
  const SHELVES_DEF: Shelf[] = [
    // Snack Shelves A & B (placed vertically at the top middle of the floor)
    { id: 'shelf_snack_1', x: 260, y: 30, width: 60, height: 110, type: 'snack', name: 'スナック棚 A', color: '#10b981', isPlacementZone: true, maxSlots: 5, filledSlots: 0 },
    { id: 'shelf_snack_2', x: 380, y: 30, width: 60, height: 110, type: 'snack', name: 'スナック棚 B', color: '#059669', isPlacementZone: true, maxSlots: 5, filledSlots: 0 },
    
    // Beverage Fridges A & B (placed vertically in the center middle-right floor, forming narrow block corridors)
    { id: 'shelf_drink_1', x: 480, y: 150, width: 55, height: 110, type: 'drink', name: '飲料冷蔵庫 A', color: '#3b82f6', isPlacementZone: true, maxSlots: 5, filledSlots: 0 },
    { id: 'shelf_drink_2', x: 590, y: 220, width: 55, height: 110, type: 'drink', name: '飲料冷蔵庫 B', color: '#2563eb', isPlacementZone: true, maxSlots: 5, filledSlots: 0 },
    
    // Bento/Oden Warmers A & B (placed horizontally at the bottom, tight corridors near cashier)
    { id: 'shelf_bento_1', x: 320, y: 380, width: 140, height: 50, type: 'bento', name: 'お弁当棚 A', color: '#ef4444', isPlacementZone: true, maxSlots: 5, filledSlots: 0 },
    { id: 'shelf_bento_2', x: 540, y: 380, width: 140, height: 50, type: 'bento', name: 'お弁当棚 B', color: '#dc2626', isPlacementZone: true, maxSlots: 5, filledSlots: 0 },
    
    // Cashier counter (decorative solid box on middle-left, forms narrow entry)
    { id: 'register_counter_1', x: 190, y: 210, width: 90, height: 110, type: 'snack', name: 'レジカウンター', color: '#4b5563', isPlacementZone: false, maxSlots: 0, filledSlots: 0 },

    // Dynamic Wagon island shelf (Added structure exactly in central map dead space to block vision)
    { id: 'shelf_island', x: 320, y: 220, width: 90, height: 60, type: 'snack', name: '特設ワゴン棚', color: '#fbbf24', isPlacementZone: true, maxSlots: 5, filledSlots: 0 },

  // ��ジカウンター', color: '#4b5563', isPlacementZone: false, maxSlots: 0, filledSlots: 0 },
  ];

  // Static walls (Solid boundaries that block vision/player)
  const WALLS = [
    // Outer border implied by canvas bounding
    // Warehouse partition wall vertical
    { x1: 160, y1: 0, x2: 160, y2: 80, isSecretDoor: false },
    { x1: 160, y1: 150, x2: 160, y2: 200, isSecretDoor: false },
    { x1: 0, y1: 200, x2: 160, y2: 200, isSecretDoor: false },

    // Breakroom partition wall
    { x1: 160, y1: 380, x2: 160, y2: 440, isSecretDoor: false },
    { x1: 0, y1: 380, x2: 160, y2: 380, isSecretDoor: false },
  ];

  // Initialize day elements when status flips to playing
  useEffect(() => {
    if (gameStatus === 'playing') {
      initializeLevel();
    }
  }, [gameStatus, shift]);

  const initializeLevel = () => {
    sound.startBGM();
    const s = stateRef.current;
    
    // Reset player position and state
    s.player = {
      x: 80,
      y: 440, // breakroom
      vx: 0,
      vy: 0,
      radius: 14,
      visibility: 0.1,
      isMoving: false,
      carryingItem: null,
      facing: 'up',
      footstepTimer: 0,
    };

    // Reset stats
    s.timeRemaining = shift.shiftDuration;
    s.alertLevel = 0;
    s.earnings = shift.basePayment;
    s.tasksCompleted = 0;
    s.cleaningCompleted = 0;
    s.footprints = [];
    s.particles = [];
    s.floatingTexts = [];
    s.wetFootstepCounter = 0;
    s.caughtCount = 0;

    // Initialize Tension Gimmicks
    s.creakyFloors = [
      { id: 'creaky_1', x: 340, y: 150, width: 35, height: 35, triggeredCooldown: 0 },
      { id: 'creaky_2', x: 230, y: 430, width: 35, height: 35, triggeredCooldown: 0 }
    ];
    s.canTowers = [
      { id: 'can_1', x: 310, y: 310, radius: 10, isKnockedOver: false },
      { id: 'can_2', x: 640, y: 80, radius: 10, isKnockedOver: false }
    ];
    s.autoDoor = { x: 480, y: 485, width: 85, height: 15, isOpen: false, openTimer: 0, soundCooldown: 0 };

    // Load shelves and reset filled status
    s.shelves = SHELVES_DEF.map(sh => ({ ...sh, filledSlots: 0 }));

    // Generate Initial warehouse products
    const sampleProductNames = {
      snack: ['スナック菓子', 'ポテトチップス', 'グミキャンディ', 'チョコレート', 'おせんべい'],
      drink: ['ほうじ茶缶', 'コカ・コーラ', 'エナジードリンク', 'ペットボトル水', '果汁100%オレンジ'],
      bento: ['鮭おにぎり', 'ハンバーグ弁当', '鶏五目ごはん', 'カツサンド', 'ツナマヨパスタ']
    };

    const newItems: Item[] = [];
    const itemTypes: Array<'snack' | 'drink' | 'bento'> = ['snack', 'drink', 'bento'];
    
    for (let i = 0; i < shift.quotaItems + 2; i++) {
      const type = itemTypes[i % itemTypes.length];
      const nameArray = sampleProductNames[type];
      const name = nameArray[Math.floor(Math.random() * nameArray.length)];
      
      // Warehouse coordinates helper
      // Left coordinate starts at 20, up to 130
      // Y coordinate starts at 30, up to 160
      newItems.push({
        id: `item_${i}_${Date.now()}`,
        type,
        name,
        // Spawn scattered in warehouse
        x: 30 + (i * 24) % 100,
        y: 40 + (i * 35) % 120,
        color: type === 'snack' ? '#34d399' : type === 'drink' ? '#60a5fa' : '#f87171',
        status: 'warehouse',
        width: 18,
        height: 18,
      });
    }
    s.items = newItems;

    // Generate Cleaning Spots (gunk/fluid is muddy puddle, dust is gray bunny)
    const newSpots: CleaningSpot[] = [];
    const spotTypes: Array<'puddle' | 'dust'> = ['puddle', 'dust'];
    const forbiddenZones = [
      { x: 230, y: 180, w: 90, h: 160 }, // register
      { x: 500, y: 60, w: 220, h: 430 }, // shelf zone
      { x: 0, y: 0, w: 160, h: 200 }, // warehouse
      { x: 0, y: 380, w: 160, h: 120 }, // breakroom
    ];

    let tries = 0;
    while (newSpots.length < shift.quotaCleaning && tries < 100) {
      tries++;
      const sx = Math.floor(Math.random() * (CANVAS_WIDTH - 80)) + 40;
      const sy = Math.floor(Math.random() * (CANVAS_HEIGHT - 80)) + 40;
      
      // Check collision with shelves, cashier, breakroom or warehouse
      const inForbidden = forbiddenZones.some(z => 
        sx >= z.x - 20 && sx <= z.x + z.w + 20 &&
        sy >= z.y - 20 && sy <= z.y + z.h + 20
      );

      if (!inForbidden) {
        newSpots.push({
          id: `clean_${newSpots.length}_${Date.now()}`,
          x: sx,
          y: sy,
          type: spotTypes[newSpots.length % spotTypes.length],
          progress: 0,
          size: 24 + Math.random() * 8,
        });
      }
    }
    s.cleaningSpots = newSpots;

    // Generate NPCs & Store Manager
    const newNpcs: GameNPC[] = [];
    
    // 1. Manager (Patrols the shop floor)
    const managerPath1 = [
      { x: 200, y: 120, wait: 12 },  // near warehouse exit (was 30)
      { x: 420, y: 90, wait: 15 },   // checking snack shelves (was 45)
      { x: 420, y: 250, wait: 12 },  // checking drink shelves (was 40)
      { x: 420, y: 410, wait: 18 },  // checking bento shelves (was 45)
      { x: 200, y: 340, wait: 20 },  // front of cashier register (was 50)
      { x: 280, y: 360, wait: 12 },  // behind counter register 1 (was 35)
      { x: 280, y: 150, wait: 24 },  // cashier check (was 60)
    ];

    const managerPath2 = [
      { x: 380, y: 440, wait: 15 },
      { x: 380, y: 200, wait: 10 },
      { x: 250, y: 100, wait: 16 },
      { x: 430, y: 150, wait: 12 },
      { x: 430, y: 320, wait: 12 },
    ];

    newNpcs.push({
      id: 'npc_manager_1',
      x: 280,
      y: 150,
      angle: Math.PI / 2,
      speed: shift.managerSpeed * 1.2, // Boost speed by 20% to increase activity
      fovAngle: 1.1, // around 63 degrees total cone
      fovRange: 165,
      patrolPath: managerPath1,
      pathIndex: 0,
      state: 'patrol',
      targetX: managerPath1[0].x,
      targetY: managerPath1[0].y,
      waitTimer: 0,
      alertLevel: 0,
      mutterText: '今日も怪しい客はいないか？',
      mutterTimer: 90,
      category: 'manager',
    });

    if (shift.managerCount > 1) {
      newNpcs.push({
        id: 'npc_manager_2',
        x: 380,
        y: 440,
        angle: -Math.PI / 2,
        speed: shift.managerSpeed * 1.1, // Boost speed by 10%
        fovAngle: 1.0,
        fovRange: 150,
        patrolPath: managerPath2,
        pathIndex: 0,
        state: 'patrol',
        targetX: managerPath2[0].x,
        targetY: managerPath2[0].y,
        waitTimer: 0,
        alertLevel: 0,
        mutterText: 'お惣菜コーナーも見回りだ。',
        mutterTimer: 120,
        category: 'manager',
      });
    }

    // 2. Customers (Optional depending on day, they walk randomly to shelves and cashier counter)
    for (let c = 0; c < shift.customerCount; c++) {
      const customerPlaces = [
        { x: 440, y: 110 },
        { x: 440, y: 260 },
        { x: 440, y: 420 },
        { x: 200, y: 300 }, // Cashier counter lineup
        { x: 350, y: 220 },
      ];
      
      const path = [
        customerPlaces[(c + 0) % customerPlaces.length],
        customerPlaces[(c + 1) % customerPlaces.length],
        customerPlaces[(c + 2) % customerPlaces.length],
        customerPlaces[(c + 3) % customerPlaces.length],
      ];

      newNpcs.push({
        id: `npc_customer_${c}`,
        x: path[0].x,
        y: path[0].y,
        angle: Math.random() * Math.PI * 2,
        speed: 1.1 + Math.random() * 0.4,
        fovAngle: 0.9,
        fovRange: 100, // smaller vision
        patrolPath: path,
        pathIndex: 1,
        state: 'patrol',
        targetX: path[1].x,
        targetY: path[1].y,
        waitTimer: Math.floor(Math.random() * 80),
        alertLevel: 0,
        mutterText: 'どれを買おうかしら？',
        mutterTimer: 150,
        category: 'customer',
      });
    }
    s.npcs = newNpcs;

    // Security Cameras (deep dark midnight surveillance)
    const newCameras: SecurityCamera[] = [];
    if (shift.camerasEnabled) {
      newCameras.push({
        id: 'cam_1',
        x: 770,
        y: 20,
        angle: Math.PI * 0.95,
        sweepStart: Math.PI * 0.7,
        sweepEnd: Math.PI * 1.2,
        sweepSpeed: 0.007,
        direction: 1,
        fovRange: 260,
        fovAngle: 0.55, // narrow beam lasers
        isTriggered: false,
      });
      newCameras.push({
        id: 'cam_2',
        x: 180,
        y: 20,
        angle: Math.PI * 0.1,
        sweepStart: -Math.PI * 0.2,
        sweepEnd: Math.PI * 0.4,
        sweepSpeed: 0.009,
        direction: 1,
        fovRange: 200,
        fovAngle: 0.55,
        isTriggered: false,
      });
    }
    s.cameras = newCameras;

    // Update state to trigger rendering overlay variables immediately
    updateUIState();
  };

  const updateUIState = () => {
    const s = stateRef.current;
    
    // Find active manager suspicion level if any
    const managers = s.npcs.filter(n => n.category === 'manager');
    const maxSuspicion = managers.length > 0 ? Math.max(...managers.map(m => m.alertLevel)) : 0;
    
    setUiState({
      time: Math.ceil(s.timeRemaining),
      quotaItems: shift.quotaItems,
      quotaCleaning: shift.quotaCleaning,
      stockedCount: s.tasksCompleted,
      cleanedCount: s.cleaningCompleted,
      earnings: s.earnings,
      isSpottedWarning: s.alertLevel > 30,
      managerSuspicion: maxSuspicion,
      carryingName: s.player.carryingItem ? s.player.carryingItem.name : null,
      isSucceeding: s.tasksCompleted >= shift.quotaItems && s.cleaningCompleted >= shift.quotaCleaning,
    });
  };

  // Helper: line segment to box intersection (LOS block testing)
  const isLineSegBlockedByRec = (x1: number, y1: number, x2: number, y2: number, rx: number, ry: number, rw: number, rh: number) => {
    // Check if either origin or player is fully inside the rectangle first
    if (x1 >= rx && x1 <= rx + rw && y1 >= ry && y1 <= ry + rh) return true;
    if (x2 >= rx && x2 <= rx + rw && y2 >= ry && y2 <= ry + rh) return true;

    // Test intersections with the 4 segment borders of the box
    const leftIntersect = getLineIntersection(x1, y1, x2, y2, rx, ry, rx, ry + rh);
    const rightIntersect = getLineIntersection(x1, y1, x2, y2, rx + rw, ry, rx + rw, ry + rh);
    const topIntersect = getLineIntersection(x1, y1, x2, y2, rx, ry, rx + rw, ry);
    const bottomIntersect = getLineIntersection(x1, y1, x2, y2, rx, ry + rh, rx + rw, ry + rh);

    return leftIntersect || rightIntersect || topIntersect || bottomIntersect;
  };

  const getLineIntersection = (p0_x: number, p0_y: number, p1_x: number, p1_y: number, p2_x: number, p2_y: number, p3_x: number, p3_y: number) => {
    let s1_x = p1_x - p0_x;
    let s1_y = p1_y - p0_y;
    let s2_x = p3_x - p2_x;
    let s2_y = p3_y - p2_y;

    let s = (-s1_y * (p0_x - p2_x) + s1_x * (p0_y - p2_y)) / (-s2_x * s1_y + s1_x * s2_y);
    let t = ( s2_x * (p0_y - p2_y) - s2_y * (p0_x - p2_x)) / (-s2_x * s1_y + s1_x * s2_y);

    if (s >= 0 && s <= 1 && t >= 0 && t <= 1) {
      return true; // Kollidieren
    }
    return false; // Keine Kollision
  };

  // Check overall LOS blocking combining shelves, partition walls, and registers
  const isLineOfSightBlocked = (x1: number, y1: number, x2: number, y2: number) => {
    const s = stateRef.current;
    
    // Check shelves and registers (treat as deep heavy fixtures)
    for (const sh of s.shelves) {
      if (isLineSegBlockedByRec(x1, y1, x2, y2, sh.x, sh.y, sh.width, sh.height)) {
        return true;
      }
    }

    // Check partition wall segments
    for (const wall of WALLS) {
      if (getLineIntersection(x1, y1, x2, y2, wall.x1, wall.y1, wall.x2, wall.y2)) {
        return true;
      }
    }
    return false;
  };

  // Safe zones where NPCs cannot see the player or walk.
  const isInsideSafeZone = (x: number, y: number): boolean => {
    // Breakroom is fully secure! (X: 0 to 160, Y: 380 to 500)
    if (x >= MAP_ZONES.breakroom.x && x <= MAP_ZONES.breakroom.x + MAP_ZONES.breakroom.w &&
        y >= MAP_ZONES.breakroom.y && y <= MAP_ZONES.breakroom.y + MAP_ZONES.breakroom.h) {
      return true;
    }
    return false;
  };

  // Mutate Player visibility based on keypress and box weight
  const processVisibilityAndState = (p: Player, keys: { [key: string]: boolean }) => {
    const isMovingNow = keys['w'] || keys['a'] || keys['s'] || keys['d'] ||
                        keys['arrowup'] || keys['arrowleft'] || keys['arrowdown'] || keys['arrowright'] ||
                        p.vx !== 0 || p.vy !== 0;

    p.isMoving = isMovingNow;

    // Determine target visibility
    let targetVis = 0.08; // very faint passive shroud
    if (isMovingNow) {
      // Shimmer gets stronger when walking
      targetVis = 0.55;
    }
    if (p.carryingItem) {
      // Carrying transparent wrap item - but the cardbox / drink box is fully solid!
      // Floating object is fully visible. Even if player is static, the item itself is visible.
      // We process that specifically in manager vision.
      targetVis = Math.max(targetVis, 0.45);
    }

    // Smoothly interpolate current visibility to keep rendering smooth and gradual
    p.visibility += (targetVis - p.visibility) * 0.1;
  };

  // Add floating notifications or coins
  const spawnFloatText = (x: number, y: number, text: string, color = '#facc15', size = 15) => {
    stateRef.current.floatingTexts.push({
      id: `text_${Date.now()}_${Math.random()}`,
      x,
      y,
      text,
      color,
      size,
      life: 50, // frames
    });
  };

  // Spark dust particles when cleaning
  const spawnParticles = (x: number, y: number, color: string, count = 8) => {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 0.4 + Math.random() * 2.0;
      stateRef.current.particles.push({
        id: `p_${Date.now()}_${Math.random()}`,
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        color,
        size: 2 + Math.random() * 3,
        alpha: 0.9,
        life: 20 + Math.random() * 20,
      });
    }
  };

  // Setup Keyboard bindings
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      stateRef.current.keysPressed[key] = true;

      // Handle Immediate triggers
      if (key === ' ' || key === 'e') {
        // Drop product or pickup product
        handleActionTrigger();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      stateRef.current.keysPressed[key] = false;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  // Handle Pickup/Drop Box action E/Space manually or for touch UI overlay
  const handleActionTrigger = () => {
    const s = stateRef.current;
    const p = s.player;

    if (p.carryingItem) {
      // 1. Try to place in valid display zone
      // Find nearest Shelf
      let placed = false;
      for (const sh of s.shelves) {
        if (!sh.isPlacementZone) continue;
        
        // Is player near the placement zone of the shelf?
        const dx = (sh.x + sh.width/2) - p.x;
        const dy = (sh.y + sh.height/2) - p.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        // Within 110px and matching snack/drink/bento type
        if (dist < 120 && sh.type === p.carryingItem.type) {
          if (sh.filledSlots < sh.maxSlots) {
            sh.filledSlots += 1;
            p.carryingItem.status = 'placed';
            
            // Dock item nicely to shelf position
            p.carryingItem.x = sh.x + 20 + (sh.filledSlots * 32);
            p.carryingItem.y = sh.y + sh.height / 2;
            
            sound.playSFX('place');
            spawnFloatText(p.x, p.y - 25, `${p.carryingItem.name} 補充！`, '#10b981', 18);
            spawnParticles(p.carryingItem.x, p.carryingItem.y, '#34d399', 15);
            
            // Add financial bonus inside of shifts
            s.earnings += 1200;
            s.tasksCompleted += 1;

            p.carryingItem = null;
            placed = true;
            updateUIState();
            break;
          } else {
            spawnFloatText(p.x, p.y - 20, "この棚はもういっぱいです！", '#ef4444', 13);
          }
        }
      }

      if (!placed) {
        // Just drop the item back down on floor
        const dropItem = p.carryingItem;
        dropItem.status = 'warehouse';
        dropItem.x = p.x;
        dropItem.y = p.y;
        p.carryingItem = null;
        sound.playSFX('pickup');
        spawnFloatText(p.x, p.y - 20, "荷物を置いた", '#cbd5e1', 14);
        updateUIState();
      }
    } else {
      // 2. Try to pickup a fresh warehouse box
      let closestItem: Item | null = null;
      let minDist = 45;

      for (const item of s.items) {
        if (item.status !== 'warehouse') continue;
        const dx = item.x - p.x;
        const dy = item.y - p.y;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d < minDist) {
          minDist = d;
          closestItem = item;
        }
      }

      if (closestItem) {
        closestItem.status = 'carried';
        p.carryingItem = closestItem;
        sound.playSFX('pickup');
        spawnFloatText(p.x, p.y - 22, `${closestItem.name}を運ぶ`, '#60a5fa', 16);
        updateUIState();
      }
    }
  };

  // Mop Action or continuous click for cleaning
  const checkMopActions = () => {
    const s = stateRef.current;
    const p = s.player;
    
    let isCleaningNow = false;

    for (const spot of s.cleaningSpots) {
      if (spot.progress >= 100) continue;

      const dx = spot.x - p.x;
      const dy = spot.y - p.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist < 32) {
        // Player is on top of garbage/puddle. Proceed with sweeping
        isCleaningNow = true;
        spot.progress += 1.8; // incremental cleaning rate per frame

        // Trigger footprint effect if wet puddle
        if (spot.type === 'puddle') {
          s.wetFootstepCounter = 4; // wet feet leave 4 footprints!
        }

        // play sound effects and sparkle
        if (Math.random() < 0.22) {
          sound.playSFX('clean');
          const pColor = spot.type === 'puddle' ? '#a5f3fc' : '#e2e8f0';
          spawnParticles(spot.x, spot.y, pColor, 4);
        }

        // Spotted clean trigger!
        if (spot.progress >= 100) {
          s.cleaningCompleted += 1;
          s.earnings += 800; // cleaning bonus
          sound.playSFX('place');
          spawnFloatText(spot.x, spot.y - 15, "クリーン ¥800", '#10b981', 16);
          spawnParticles(spot.x, spot.y, '#facc15', 18);
          updateUIState();
        }
      }
    }
  };

  // Main animation / physics routine loop
  useEffect(() => {
    let animId: number;

    const gameLoop = (timestamp: number) => {
      if (gameStatus !== 'playing') {
        stateRef.current.lastTime = timestamp;
        animId = requestAnimationFrame(gameLoop);
        return;
      }

      const s = stateRef.current;
      const elapsedSec = (timestamp - s.lastTime) / 1000;
      s.lastTime = timestamp;

      // Decrement Timer limit
      s.timeRemaining -= elapsedSec;
      
      // Heartbeat clock tick warning on last 10s
      if (s.timeRemaining <= 10 && s.timeRemaining > 0 && Math.floor(s.timeRemaining + elapsedSec) !== Math.floor(s.timeRemaining)) {
        sound.playSFX('clockTick');
      }

      if (s.timeRemaining <= 0) {
        // Check shift requirements met or not
        if (s.tasksCompleted >= shift.quotaItems && s.cleaningCompleted >= shift.quotaCleaning) {
          sound.stopBGM();
          sound.playSFX('complete');
          onDayCompleted(s.earnings, s.earnings + s.tasksCompleted * 100 + s.cleaningCompleted * 150);
        } else {
          sound.stopBGM();
          onDayFailed();
        }
        return;
      }

      // 1. Process movement and coordinates
      updatePlayerMovement();
      updateGimmicks(elapsedSec);
      processVisibilityAndState(s.player, s.keysPressed);
      checkMopActions();

      // 2. Track dirty steps footprint paints
      processFootprints();

      // 3. Process NPC AI State Machine (Manager, Customers)
      updateNPCs(elapsedSec);

      // 4. Update cameras
      updateCameras(elapsedSec);

      // 5. Particles and float text kinetics
      s.particles.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.alpha -= 0.015;
        p.life--;
      });
      s.particles = s.particles.filter(p => p.life > 0 && p.alpha > 0);

      s.floatingTexts.forEach(ft => {
        ft.y -= 0.65; // float upwards
        ft.life--;
      });
      s.floatingTexts = s.floatingTexts.filter(ft => ft.life > 0);

      // Periodic state replication updates
      if (Math.random() < 0.03) {
        updateUIState();
      }

      // Render onto canvas board
      drawGame();

      animId = requestAnimationFrame(gameLoop);
    };

    // Begin Loop
    stateRef.current.lastTime = performance.now();
    animId = requestAnimationFrame(gameLoop);

    return () => {
      cancelAnimationFrame(animId);
    };
  }, [gameStatus, shift]);

  // Handle Player velocity vector logic and bounds collision
  const updatePlayerMovement = () => {
    const s = stateRef.current;
    const p = s.player;
    const keys = s.keysPressed;

    let targetVx = 0;
    let targetVy = 0;
    const maxSpeed = p.carryingItem ? 2.5 : 3.8; // slows down while carrying hefty boxes!

    if (keys['w'] || keys['arrowup']) {
      targetVy = -maxSpeed;
      p.facing = 'up';
    }
    if (keys['s'] || keys['arrowdown']) {
      targetVy = maxSpeed;
      p.facing = 'down';
    }
    if (keys['a'] || keys['arrowleft']) {
      targetVx = -maxSpeed;
      p.facing = 'left';
    }
    if (keys['d'] || keys['arrowright']) {
      targetVx = maxSpeed;
      p.facing = 'right';
    }

    // smooth damp velocities
    p.vx += (targetVx - p.vx) * 0.22;
    p.vy += (targetVy - p.vy) * 0.22;

    const nextX = p.x + p.vx;
    const nextY = p.y + p.vy;

    // Boundary checking & Collision against shelves, desks and outer limits
    let canMoveX = true;
    let canMoveY = true;

    // Outer limits bounds
    if (nextX < p.radius || nextX > CANVAS_WIDTH - p.radius) canMoveX = false;
    if (nextY < p.radius || nextY > CANVAS_HEIGHT - p.radius) canMoveY = false;

    // Check shelf physical overlaps
    for (const sh of s.shelves) {
      // check X overlap
      if (nextX + p.radius > sh.x && nextX - p.radius < sh.x + sh.width &&
          p.y + p.radius > sh.y && p.y - p.radius < sh.y + sh.height) {
        canMoveX = false;
      }
      // check Y overlap
      if (p.x + p.radius > sh.x && p.x - p.radius < sh.x + sh.width &&
          nextY + p.radius > sh.y && nextY - p.radius < sh.y + sh.height) {
        canMoveY = false;
      }
    }

    // Check solid walls partition borders
    for (const wall of WALLS) {
      // We check if line segment wall intersects circular trajectory
      // Since partition walls are static vertical or horizontal lines, we can mock simple bounding
      // Warehouse partition limits: vertical line from x=160
      if (wall.x1 === wall.x2) { // vertical lines
        const minY = Math.min(wall.y1, wall.y2);
        const maxY = Math.max(wall.y1, wall.y2);
        
        // Colide X
        if (p.y >= minY - p.radius && p.y <= maxY + p.radius) {
          if ((p.x <= wall.x1 && nextX + p.radius > wall.x1) || (p.x >= wall.x1 && nextX - p.radius < wall.x1)) {
            canMoveX = false;
          }
        }
        // Colide Y
        if (nextY >= minY - p.radius && nextY <= maxY + p.radius) {
          if (p.x + p.radius > wall.x1 && p.x - p.radius < wall.x1) {
            canMoveY = false;
          }
        }
      } else { // horizontal lines
        const minX = Math.min(wall.x1, wall.x2);
        const maxX = Math.max(wall.x1, wall.x2);
        
        // Colide Y
        if (p.x >= minX - p.radius && p.x <= maxX + p.radius) {
          if ((p.y <= wall.y1 && nextY + p.radius > wall.y1) || (p.y >= wall.y1 && nextY - p.radius < wall.y1)) {
            canMoveY = false;
          }
        }
        // Colide X
        if (nextX >= minX - p.radius && nextX <= maxX + p.radius) {
          if (p.y + p.radius > wall.y1 && p.y - p.radius < wall.y1) {
            canMoveX = false;
          }
        }
      }
    }

    if (canMoveX) p.x = nextX;
    if (canMoveY) p.y = nextY;

    // Slow moving update item coords too if carried
    if (p.carryingItem) {
      p.carryingItem.x = p.x;
      p.carryingItem.y = p.y - 12; // item hovers above player
    }
  };

  // Dynamics systems - Creaky floor, Can tower, Automatic Door
  const updateGimmicks = (elapsed: number) => {
    const s = stateRef.current;
    const p = s.player;

    // 1. Creaky floor trigger
    s.creakyFloors.forEach(cf => {
      if (cf.triggeredCooldown > 0) {
        cf.triggeredCooldown -= elapsed * 60; // decrement frames approximately
      }

      const isInside = Math.abs(p.x - cf.x) < cf.width / 2 && Math.abs(p.y - cf.y) < cf.height / 2;
      if (p.isMoving && isInside && cf.triggeredCooldown <= 0) {
        cf.triggeredCooldown = 180; // 3 seconds cooldown
        sound.playSFX('clean'); // play creak noise
        spawnFloatText(cf.x, cf.y - 10, "ギィ…ッ！（足元がきしんだ！）", '#fb923c', 13);
        
        // Attract managers to this location
        s.npcs.forEach(npc => {
          if (npc.category === 'manager') {
            npc.state = 'investigate';
            npc.targetX = cf.x;
            npc.targetY = cf.y;
            npc.waitTimer = 90;
            npc.mutterText = "ん！？ 今のきしむ音、まさか誰か！？";
            npc.mutterTimer = 110;
          }
        });
      }
    });

    // 2. Can Tower collapse trigger
    s.canTowers.forEach(ct => {
      if (ct.isKnockedOver) return;

      const dx = p.x - ct.x;
      const dy = p.y - ct.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist < p.radius + ct.radius + 3) {
        ct.isKnockedOver = true;
        sound.playSFX('spotted'); // loud crashing alert sound
        spawnFloatText(ct.x, ct.y - 25, "⚠️ ガシャァァン！！！（スチール缶が崩れた！）", '#f87171', 15);
        spawnParticles(ct.x, ct.y, '#94a3b8', 15); // scatter grey tin can debris

        // Distores all managers alert meter and rushing speed
        s.npcs.forEach(npc => {
          if (npc.category === 'manager') {
            npc.state = 'investigate';
            npc.targetX = ct.x;
            npc.targetY = ct.y;
            npc.waitTimer = 130; // heavy long inspect
            npc.alertLevel = Math.min(100, npc.alertLevel + 28); // high suspicion jump
            npc.mutterText = "おわぁっ！ 缶詰コーナーで大惨事だ！";
            npc.mutterTimer = 120;
          }
        });
      }
    });

    // 3. Automatic Door sensor logic
    let doorShouldOpen = false;
    const ad = s.autoDoor;

    if (ad.soundCooldown > 0) ad.soundCooldown -= elapsed * 60;
    if (ad.openTimer > 0) ad.openTimer -= elapsed * 60;

    // Check if player or any walking NPC is near the automatic door at bottom middle
    const pD = Math.sqrt((p.x - ad.x)**2 + (p.y - ad.y)**2);
    if (pD < 45) doorShouldOpen = true;

    s.npcs.forEach(npc => {
      const npcD = Math.sqrt((npc.x - ad.x)**2 + (npc.y - ad.y)**2);
      if (npcD < 45) doorShouldOpen = true;
    });

    if (doorShouldOpen) {
      ad.isOpen = true;
      ad.openTimer = 90; // keep open

      if (ad.soundCooldown <= 0) {
        ad.soundCooldown = 280; // cooldown
        sound.playSFX('complete'); // played as elegant shop chime
        spawnFloatText(ad.x, ad.y - 20, "🎵 ピンポーン、自動ドアが開きました", '#a5f3fc', 13);
        
        s.npcs.forEach(npc => {
          if (npc.category === 'manager' && npc.state === 'patrol') {
            // Managers slightly suspect midnight entries
            npc.mutterText = "自動ドア…？ 誰か来店したか？";
            npc.mutterTimer = 100;
          }
        });
      }
    } else {
      if (ad.openTimer <= 0) {
        ad.isOpen = false;
      }
    }
  };

  // Footprint simulation
  const processFootprints = () => {
    const s = stateRef.current;
    const p = s.player;

    if (p.isMoving && s.wetFootstepCounter > 0) {
      p.footstepTimer++;
      if (p.footstepTimer > 15) { // paint step trace every 15 frames
        p.footstepTimer = 0;
        s.wetFootstepCounter--;

        // Determine left/right offset footprint angle
        let angle = 0;
        if (p.facing === 'up') angle = -Math.PI / 2;
        if (p.facing === 'down') angle = Math.PI / 2;
        if (p.facing === 'left') angle = Math.PI;
        if (p.facing === 'right') angle = 0;

        s.footprints.push({
          id: `step_${Date.now()}`,
          x: p.x + (Math.random() * 6 - 3),
          y: p.y + (Math.random() * 6 - 3),
          opacity: 0.8,
          angle: angle,
          life: 300, // persists for 300 frames
        });
      }
    }

    // fade footprints slowly
    s.footprints.forEach(fp => {
      fp.life--;
      fp.opacity = Math.max(0, fp.life / 300);
    });
    s.footprints = s.footprints.filter(fp => fp.life > 0);
  };

  // NPC IA Pathfinding and patrol states
  const updateNPCs = (elapsed: number) => {
    const s = stateRef.current;
    
    s.npcs.forEach(npc => {
      // Decrement mutter timers
      if (npc.mutterTimer > 0) {
        npc.mutterTimer--;
      } else {
        if (Math.random() < shift.mutterChance) {
          const mutters = npc.category === 'manager' ? [
            'サボっている奴はいないか？',
            'おや？何か動いたような…',
            '商品を綺麗に並べておこう。',
            'ふむ、この床、少し汚れていないか？',
            '防犯セキュリティは完璧だぞ',
            '見つかったら即バイト代から減点だ！'
          ] : [
            '今夜のご飯はなににしよう？',
            'お茶のペットボトルはどこかしら？',
            '少し寒気がするんだけど？気のせい？',
            'レジにお会計したいんだけど。',
            '透明人間なんて、都市伝説よね。'
          ];
          npc.mutterText = mutters[Math.floor(Math.random() * mutters.length)];
          npc.mutterTimer = 140; // show mutter for 140 frames
        }
      }

      // 1. Check if NPC spots Player inside vision cone/light cone
      const distToPlayer = Math.sqrt((s.player.x - npc.x) ** 2 + (s.player.y - npc.y) ** 2);
      let canSeePlayer = false;

      // Don't notice the player inside safe houses/Breakroom
      if (distToPlayer < npc.fovRange && !isInsideSafeZone(s.player.x, s.player.y)) {
        // Calculate angle to player
        const dx = s.player.x - npc.x;
        const dy = s.player.y - npc.y;
        let angleToPlayer = Math.atan2(dy, dx);
        
        // Normalize angle difference to [-PI, PI]
        let diffAngle = angleToPlayer - npc.angle;
        while (diffAngle < -Math.PI) diffAngle += Math.PI * 2;
        while (diffAngle > Math.PI) diffAngle -= Math.PI * 2;

        if (Math.abs(diffAngle) < npc.fovAngle / 2) {
          // Line of Sight block checking
          if (!isLineOfSightBlocked(npc.x, npc.y, s.player.x, s.player.y)) {
            canSeePlayer = true;
          }
        }
      }

      // Suspense factors: if player carrying a box, they are carrying a solid, suspicious floating item!
      // Therefore, visual detect rate increases!
      let detectionStrengh = 0;
      if (canSeePlayer) {
        if (s.player.carryingItem) {
          // Floating boxes are extremely suspicious to manager
          detectionStrengh = 2.0; // very fast spot
        } else {
          // Proportionate to shimmer/movement visibility
          detectionStrengh = s.player.visibility;
        }
      }

      if (canSeePlayer && detectionStrengh > 0.15) {
        // Suspicion increases!
        const chargeFactor = npc.category === 'manager' ? 2.5 : 1.25;
        npc.alertLevel = Math.min(100, npc.alertLevel + detectionStrengh * chargeFactor);
        
        if (npc.category === 'manager') {
          npc.state = 'investigate';
          npc.targetX = s.player.x;
          npc.targetY = s.player.y;
          npc.waitTimer = 30; // focus eyes on suspicious spot
          npc.mutterText = "だ、誰かそこにいるのか！？";
          npc.mutterTimer = 80;
        } else {
          npc.mutterText = "えっ！？いま何か影が見えた…？";
          npc.mutterTimer = 60;
        }

        // Play warning buzz at intervals
        if (Math.random() < 0.08) {
          sound.playSFX('clockTick');
        }

        // TRIGGER FULL SPOTTED CATASTROPHE!
        if (npc.alertLevel >= 100) {
          handleSpottedByNPC(npc);
        }
      } else {
        // Decay NPC alert level slowly when safe
        npc.alertLevel = Math.max(0, npc.alertLevel - 0.4);
      }

      // Check if manager spots footprints on the floor to inspect them!
      if (npc.category === 'manager' && npc.state === 'patrol') {
        let nearestFootprint: Footprint | null = null;
        let minFpDist = 120; // hearing/seeing range for wet marks
        
        s.footprints.forEach(fp => {
          const d = Math.sqrt((fp.x - npc.x)**2 + (fp.y - npc.y)**2);
          if (d < minFpDist) {
            // Check LOS
            if (!isLineOfSightBlocked(npc.x, npc.y, fp.x, fp.y)) {
              minFpDist = d;
              nearestFootprint = fp;
            }
          }
        });

        if (nearestFootprint) {
          npc.state = 'investigate';
          npc.targetX = (nearestFootprint as Footprint).x;
          npc.targetY = (nearestFootprint as Footprint).y;
          npc.waitTimer = 60; // inspect footprints
          npc.mutterText = "ん？床に濡れた足跡があるな…？";
          npc.mutterTimer = 100;
          
          // delete the footprint so he doesn't loop forever
          s.footprints = s.footprints.filter(fp => fp.id !== (nearestFootprint as Footprint).id);
        }
      }

      // 2. State Machine Navigation & Movement mechanics
      if (npc.state === 'patrol') {
        const dx = npc.targetX - npc.x;
        const dy = npc.targetY - npc.y;
        const distance = Math.sqrt(dx * dx + dy * dy);

        if (distance < 12) {
          // Reached checkpoint! Handle wait or advance path
          const currentPoint = npc.patrolPath[npc.pathIndex];
          
          // Managers NEVER stop patrol walking (tension & continuous pacing)
          const isManagerAndPatrolling = npc.category === 'manager';
          
          if (currentPoint.wait && npc.waitTimer === 0 && !isManagerAndPatrolling) {
            // Randomize the wait duration slightly (between 60% and 140%) to make it dynamic!
            const randomizedWait = Math.round(currentPoint.wait * (0.6 + Math.random() * 0.8));
            npc.waitTimer = Math.max(randomizedWait, 20);
          } else if (npc.waitTimer > 0 && !isManagerAndPatrolling) {
            npc.waitTimer--;
            
            // Turn head around randomly and organically! Focus on random look-around directions
            if (!npc.headTurnOffset || Math.random() < 0.05) {
              npc.headTurnOffset = (Math.random() - 0.5) * 1.8; // look left or right randomly up to ~100 degrees
            }
            
            // Smoothly look towards the target look-around angle
            const baseFaceAngle = Math.atan2(dy, dx);
            const targetFaceAngle = baseFaceAngle + (npc.headTurnOffset || 0);
            const angleDiff = targetFaceAngle - npc.angle;
            const normalizedDiff = Math.atan2(Math.sin(angleDiff), Math.cos(angleDiff));
            npc.angle += normalizedDiff * 0.15; // Smooth rotation
          } else {
            // Pick next path node randomly to make movement completely unpredictable,
            // with a soft proximity bias to the player for managers (tension bias).
            let nextIndex = npc.pathIndex;
            if (npc.patrolPath.length > 1) {
              const candidateIndices: number[] = [];
              for (let i = 0; i < npc.patrolPath.length; i++) {
                if (i !== npc.pathIndex) {
                  candidateIndices.push(i);
                }
              }

              if (npc.category === 'manager') {
                // Weighted selection - closest nodes to player gain higher weights
                const weights = candidateIndices.map(idx => {
                  const pt = npc.patrolPath[idx];
                  const distToPlayer = Math.sqrt((pt.x - s.player.x) ** 2 + (pt.y - s.player.y) ** 2);
                  // High weight for being near player (closer than 350px)
                  const score = Math.max(0, 350 - distToPlayer) / 40; // Max addition of ~8.7 points
                  return 1.0 + score;
                });

                const totalWeight = weights.reduce((sum, w) => sum + w, 0);
                let choice = Math.random() * totalWeight;
                let selectedIdx = candidateIndices[0];

                for (let wIdx = 0; wIdx < candidateIndices.length; wIdx++) {
                  choice -= weights[wIdx];
                  if (choice <= 0) {
                    selectedIdx = candidateIndices[wIdx];
                    break;
                  }
                }
                nextIndex = selectedIdx;
              } else {
                nextIndex = candidateIndices[Math.floor(Math.random() * candidateIndices.length)];
              }
            } else {
              nextIndex = 0;
            }
            
            npc.pathIndex = nextIndex;
            const nextNode = npc.patrolPath[npc.pathIndex];
            npc.targetX = nextNode.x;
            npc.targetY = nextNode.y;
            npc.headTurnOffset = 0; // reset look-around for new travel path

            // Immersive random mutterings corresponding to chosen random patrol point
            if (npc.category === 'manager') {
              const managerMutters = [
                "裏口のセキュリティを確認しよう…",
                "陳列棚の菓子、売れ行きはどうだ？",
                "お茶やコーヒーの在庫を点検するか。",
                "惣菜・お弁当コーナーを監視しておこう。",
                "レジ付近に不審な足跡や形跡はないかな…？",
                "レジカウンターの裏側を整理しておくか…",
                "床が汚れていないかチェックしよう。"
              ];
              npc.mutterText = managerMutters[npc.pathIndex % managerMutters.length];
              npc.mutterTimer = 100;
            } else {
              const customerMutters = [
                "お夜食でも探すかな…",
                "冷たいお茶が飲みたいかも。",
                "何かおやつ買って帰ろう…",
                "お弁当、まだ残ってるかな？"
              ];
              if (Math.random() < 0.4) {
                npc.mutterText = customerMutters[Math.floor(Math.random() * customerMutters.length)];
                npc.mutterTimer = 80;
              }
            }
          }
        } else {
          // Walk towards target node with subtle organic head sway (scanning wide store lanes)
          const baseAngle = Math.atan2(dy, dx);
          // Subtle organic scanning effect (angle sweeps back and forth while walking)
          const scanningSway = Math.sin(Date.now() * 0.003 + npc.id.charCodeAt(0) * 10) * 0.22;
          npc.angle = baseAngle + scanningSway;
          npc.x += Math.cos(baseAngle) * npc.speed;
          npc.y += Math.sin(baseAngle) * npc.speed;
        }
      } else if (npc.state === 'investigate') {
        const dx = npc.targetX - npc.x;
        const dy = npc.targetY - npc.y;
        const distance = Math.sqrt(dx * dx + dy * dy);

        if (distance < 15) {
          if (npc.waitTimer > 0) {
            npc.waitTimer--;
            // sweeps head side to side investigating
            npc.angle = Math.atan2(dy, dx) + Math.sin(npc.waitTimer * 0.15) * 0.45;
          } else {
            // Investigation complete, resume patrol
            npc.state = 'patrol';
            // find nearest node path index to rejoin smoothly
            let nearestIdx = 0;
            let minNodeD = 9999;
            npc.patrolPath.forEach((pt, idx) => {
              const d = Math.sqrt((pt.x - npc.x)**2 + (pt.y - npc.y)**2);
              if (d < minNodeD) {
                minNodeD = d;
                nearestIdx = idx;
              }
            });
            npc.pathIndex = nearestIdx;
            npc.targetX = npc.patrolPath[nearestIdx].x;
            npc.targetY = npc.patrolPath[nearestIdx].y;
            npc.mutterText = "気のせいか…。勘違いだな。";
            npc.mutterTimer = 90;
          }
        } else {
          // walk to suspect coordinate
          npc.angle = Math.atan2(dy, dx);
          npc.x += Math.cos(npc.angle) * npc.speed * 1.25; // hurries slightly
          npc.y += Math.sin(npc.angle) * npc.speed * 1.25;
        }
      }
    });

    // Mirror updates back to UI
    const totalMaxCritAlert = Math.max(...s.npcs.map(n => n.alertLevel));
    s.alertLevel = totalMaxCritAlert;
  };

  // Cameras sweeps
  const updateCameras = (elapsed: number) => {
    const s = stateRef.current;
    
    s.cameras.forEach(cam => {
      // sweep camera back and forth
      cam.angle += cam.sweepSpeed * cam.direction;
      if (cam.angle > cam.sweepEnd) {
        cam.angle = cam.sweepEnd;
        cam.direction = -1;
      } else if (cam.angle < cam.sweepStart) {
        cam.angle = cam.sweepStart;
        cam.direction = 1;
      }

      // Check if camera spots player (laser trip wire)
      const distToPlayer = Math.sqrt((s.player.x - cam.x)**2 + (s.player.y - cam.y)**2);
      let spotted = false;

      if (distToPlayer < cam.fovRange && !isInsideSafeZone(s.player.x, s.player.y)) {
        const dx = s.player.x - cam.x;
        const dy = s.player.y - cam.y;
        let angleToPlayer = Math.atan2(dy, dx);
        
        // Normalize Angle
        let diffAngle = angleToPlayer - cam.angle;
        while (diffAngle < -Math.PI) diffAngle += Math.PI * 2;
        while (diffAngle > Math.PI) diffAngle -= Math.PI * 2;

        if (Math.abs(diffAngle) < cam.fovAngle / 2) {
          if (!isLineOfSightBlocked(cam.x, cam.y, s.player.x, s.player.y)) {
            // Camera check is laser sensor - triggers alarm instantly if player moves or holds box!
            if (s.player.isMoving || s.player.carryingItem) {
              spotted = true;
            }
          }
        }
      }

      cam.isTriggered = spotted;
      if (spotted) {
        // Trigger all patrol managers to rush to camera spot!
        s.npcs.forEach(npc => {
          if (npc.category === 'manager') {
            npc.state = 'investigate';
            npc.targetX = s.player.x;
            npc.targetY = s.player.y;
            npc.waitTimer = 70;
            npc.alertLevel = Math.min(100, npc.alertLevel + 1.2);
            npc.mutterText = "警告！カメラが異常を検知した！";
            npc.mutterTimer = 85;
          }
        });

        if (Math.random() < 0.11) {
          sound.playSFX('spotted');
          spawnFloatText(s.player.x, s.player.y - 20, "カメラセンサー作動中！", '#ef4444', 15);
        }
      }
    });
  };

  // SPOT ALARM CRITICAL EVENT Handler
  // Reset player to safe Breakroom, deduct score, spawn angry warning logs
  const handleSpottedByNPC = (npc: GameNPC) => {
    const s = stateRef.current;
    
    sound.playSFX('spotted');
    s.caughtCount += 1;

    // Deduct salary penalty!
    const penalty = 3000;
    s.earnings = Math.max(0, s.earnings - penalty);
    
    // Spawn float error tags
    spawnFloatText(s.player.x, s.player.y - 30, `店長に見つかった！ -¥${penalty.toLocaleString()}`, '#ef4444', 18);
    spawnParticles(s.player.x, s.player.y, '#f87171', 25);

    // If player carrying item, return it to nearest warehouse position so they lose progress
    if (s.player.carryingItem) {
      const dropItem = s.player.carryingItem;
      dropItem.status = 'warehouse';
      dropItem.x = 80 + Math.random() * 40;
      dropItem.y = 80 + Math.random() * 40;
      s.player.carryingItem = null;
    }

    // Teleport player back to safely lock in the breakaway zone
    s.player.x = 80;
    s.player.y = 440;
    s.player.vx = 0;
    s.player.vy = 0;
    s.player.visibility = 0.1;
    s.player.isMoving = false;

    // reset spotting npc focus
    npc.alertLevel = 0;
    npc.state = 'idle';
    npc.waitTimer = 85;
    npc.mutterText = "おい！今そこに誰かいたな！？幻か…？";
    npc.mutterTimer = 130;

    // Alert sound play
    setTimeout(() => {
      npc.state = 'patrol';
      s.npcs.forEach(n => { n.alertLevel = 0; });
    }, 1800);

    updateUIState();
  };

  // Drawing primitives on Canvas
  const drawGame = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const s = stateRef.current;

    // Clean canvas completely
    ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // 1. Draw floor tiles background (neat convenience store gray grids)
    const tileSize = 40;
    ctx.strokeStyle = '#e5e7eb';
    ctx.lineWidth = 1;
    ctx.fillStyle = '#f9fafb';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    for (let x = 0; x < CANVAS_WIDTH; x += tileSize) {
      for (let y = 0; y < CANVAS_HEIGHT; y += tileSize) {
        ctx.strokeRect(x, y, tileSize, tileSize);
      }
    }

    // Draw area labels & highlight safe house breakroom & warehouse
    // A. Warehouse partition
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(MAP_ZONES.warehouse.x, MAP_ZONES.warehouse.y, MAP_ZONES.warehouse.w, MAP_ZONES.warehouse.h);
    
    // B. Breakroom partition
    ctx.fillStyle = '#f0fdf4';
    ctx.fillRect(MAP_ZONES.breakroom.x, MAP_ZONES.breakroom.y, MAP_ZONES.breakroom.w, MAP_ZONES.breakroom.h);

    // Draw borders of zones
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.strokeRect(MAP_ZONES.warehouse.x, MAP_ZONES.warehouse.y, MAP_ZONES.warehouse.w, MAP_ZONES.warehouse.h);
    ctx.strokeRect(MAP_ZONES.breakroom.x, MAP_ZONES.breakroom.y, MAP_ZONES.breakroom.w, MAP_ZONES.breakroom.h);

    // Text labels
    ctx.font = 'bold 11px sans-serif';
    ctx.fillStyle = '#64748b';
    ctx.fillText('倉庫【仕入れ品】', 12, 20);
    ctx.fillStyle = '#15803d';
    ctx.fillText('休憩室【安全室】', 12, 398);

    // 2. Draw partition walls
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    WALLS.forEach(wall => {
      ctx.beginPath();
      ctx.moveTo(wall.x1, wall.y1);
      ctx.lineTo(wall.x2, wall.y2);
      ctx.stroke();
    });

    // 3. Draw footprints on floor
    s.footprints.forEach(fp => {
      ctx.save();
      ctx.translate(fp.x, fp.y);
      ctx.rotate(fp.angle);
      
      // Paint tiny water drop footprints
      ctx.fillStyle = `rgba(14, 116, 144, ${fp.opacity * 0.65})`;
      ctx.beginPath();
      ctx.arc(0, -3, 3, 0, Math.PI * 2);
      ctx.arc(4, 2, 2, 0, Math.PI * 2);
      ctx.fill();
      
      ctx.restore();
    });

    // 4. Draw cleaning spots (garbage fluid mud or dust bunnies)
    s.cleaningSpots.forEach(spot => {
      if (spot.progress >= 100) return;

      ctx.save();
      ctx.translate(spot.x, spot.y);

      // outer pulse indication
      const progressRatio = spot.progress / 100;
      
      if (spot.type === 'puddle') { // Wet puddle
        ctx.fillStyle = 'rgba(186, 230, 253, 0.75)'; // cyan-ish water puddle
        ctx.beginPath();
        ctx.ellipse(0, 0, spot.size * (1 - progressRatio), spot.size * 0.65 * (1 - progressRatio), 2.1, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 1;
        ctx.stroke();
      } else { // Dust Bunny spot
        ctx.fillStyle = 'rgba(148, 163, 184, 0.7)'; // soft grey dust
        ctx.beginPath();
        ctx.arc(0, 0, spot.size * 0.8 * (1 - progressRatio), 0, Math.PI * 2);
        ctx.arc(-4, 2, spot.size * 0.5 * (1 - progressRatio), 0, Math.PI * 2);
        ctx.arc(5, -2, spot.size * 0.6 * (1 - progressRatio), 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#64748b';
        ctx.font = '10px sans-serif';
        // Tiny dust cross marks
        ctx.fillText('×', -6, 2);
        ctx.fillText('×', 2, -1);
      }

      // Draw active cleaning progress bar if being cleaned
      if (spot.progress > 0) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.4)';
        ctx.fillRect(-15, -spot.size - 8, 30, 4);
        ctx.fillStyle = '#10b981';
        ctx.fillRect(-15, -spot.size - 8, 30 * progressRatio, 4);
      }

      ctx.restore();
    });

    // 4.1. Draw creaky floors
    s.creakyFloors.forEach(cf => {
      ctx.save();
      ctx.translate(cf.x, cf.y);
      
      // Gentle brown wooden plank styling
      ctx.fillStyle = 'rgba(217, 119, 6, 0.14)'; // semi-transparent ambient warning
      ctx.fillRect(-cf.width/2, -cf.height/2, cf.width, cf.height);
      
      ctx.strokeStyle = 'rgba(180, 83, 9, 0.45)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(-cf.width/2, -cf.height/2, cf.width, cf.height);
      
      // Plank lines inside
      ctx.beginPath();
      ctx.moveTo(-cf.width/2 + 10, -cf.height/2);
      ctx.lineTo(-cf.width/2 + 10, cf.height/2);
      ctx.moveTo(cf.width/2 - 10, -cf.height/2);
      ctx.lineTo(cf.width/2 - 10, cf.height/2);
      ctx.stroke();

      // little warning footprint sign (implied "watch out")
      ctx.fillStyle = 'rgba(180, 83, 9, 0.55)';
      ctx.font = '8px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🔊 軋み床', 0, 3);
      
      ctx.restore();
    });

    // 4.2. Draw can towers
    s.canTowers.forEach(ct => {
      ctx.save();
      ctx.translate(ct.x, ct.y);

      if (!ct.isKnockedOver) {
        // Pyramid canned pile
        ctx.fillStyle = '#94a3b8'; // steel blue silver
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 1;

        // Draw multiple stacked circles
        [-8, 0, 8].forEach(dx => {
          ctx.beginPath();
          ctx.arc(dx, 4, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });
        [-4, 4].forEach(dx => {
          ctx.beginPath();
          ctx.arc(dx, -2, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });
        ctx.beginPath();
        ctx.arc(0, -8, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        
        ctx.fillStyle = '#ef4444';
        ctx.font = 'bold 7px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('CAN', 0, -13);
      } else {
        // Scattered flat collapsed tins
        ctx.fillStyle = '#cbd5e1';
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 0.8;
        
        const offsets = [
          {x: -12, y: 6, r: 0.8},
          {x: 6, y: -4, r: 2.1},
          {x: -2, y: 8, r: 1.2},
          {x: 10, y: 4, r: -0.4}
        ];
        offsets.forEach(off => {
          ctx.save();
          ctx.translate(off.x, off.y);
          ctx.rotate(off.r);
          ctx.fillRect(-5, -2, 10, 4);
          ctx.strokeRect(-5, -2, 10, 4);
          ctx.restore();
        });
      }

      ctx.restore();
    });

    // 4.3. Draw automatic door
    const ad = s.autoDoor;
    ctx.save();
    ctx.translate(ad.x, ad.y);

    // Track frame line
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-ad.width/2, 0);
    ctx.lineTo(ad.width/2, 0);
    ctx.stroke();

    // Sliding glass panels
    ctx.fillStyle = ad.isOpen ? 'rgba(56, 189, 248, 0.15)' : 'rgba(56, 189, 248, 0.45)';
    ctx.strokeStyle = '#0ea5e9';
    ctx.lineWidth = 1.5;

    const panelW = ad.width * 0.42;
    const offset = ad.isOpen ? ad.width * 0.45 : 0; // slide away outwards

    // Left Panel
    ctx.fillRect(-ad.width/2 - offset, -5, panelW, 10);
    ctx.strokeRect(-ad.width/2 - offset, -5, panelW, 10);
    
    // Right Panel
    ctx.fillRect(ad.width/2 - panelW + offset, -5, panelW, 10);
    ctx.strokeRect(ad.width/2 - panelW + offset, -5, panelW, 10);

    // Door signage label
    ctx.fillStyle = '#0ea5e9';
    ctx.font = 'bold 7px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(ad.isOpen ? 'OPEN' : 'ENTRY', 0, -8);

    ctx.restore();

    // 5. Draw static shelves visual displays
    s.shelves.forEach(sh => {
      // wood/metallic frame styling
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(sh.x, sh.y, sh.width, sh.height);
      
      // shelf top trim colored by section type
      ctx.fillStyle = sh.color;
      ctx.fillRect(sh.x, sh.y, sh.width, 8);
      
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2;
      ctx.strokeRect(sh.x, sh.y, sh.width, sh.height);

      // Render shelves stock count graphics inside
      if (sh.isPlacementZone) {
        ctx.fillStyle = '#fff';
        ctx.textAlign = 'right';
        ctx.font = '10px monospace';
        ctx.fillText(`${sh.filledSlots}/${sh.maxSlots}`, sh.x + sh.width - 6, sh.y + sh.height - 6);

        // draw small pixel boxes to signify filled stock
        for (let i = 0; i < sh.filledSlots; i++) {
          ctx.fillStyle = sh.type === 'snack' ? '#34d399' : sh.type === 'drink' ? '#3b82f6' : '#ef4444';
          ctx.fillRect(sh.x + 12 + i * 26, sh.y + 16, 20, 18);
          ctx.strokeStyle = '#1e293b';
          ctx.lineWidth = 1;
          ctx.strokeRect(sh.x + 12 + i * 26, sh.y + 16, 20, 18);
        }
      } else {
        // decorative cash register counter display
        ctx.fillStyle = '#4b5563';
        // register outline
        ctx.fillRect(sh.x + 15, sh.y + 30, 60, 40);
        ctx.fillStyle = '#374151';
        ctx.fillRect(sh.x + 25, sh.y + 100, 40, 50);
        
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 9px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('CASHIER', sh.x + sh.width / 2, sh.y + 24);
      }
    });

    // 6. Draw floor warehouse items
    s.items.forEach(item => {
      if (item.status === 'warehouse') {
        ctx.save();
        ctx.translate(item.x, item.y);

        // draw cute shipping box
        ctx.fillStyle = '#d97706'; // cardboard amber-600
        ctx.fillRect(-item.width/2, -item.height/2, item.width, item.height);
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-item.width/2, -item.height/2, item.width, item.height);

        // box lid stripes tape mark
        ctx.fillStyle = item.color;
        ctx.fillRect(-item.width/2, -2, item.width, 4);

        // item label text
        ctx.fillStyle = '#fef08a';
        ctx.font = 'bold 7px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(item.type[0].toUpperCase(), 0, 3);

        ctx.restore();
      }
    });

    // 7. Render Security Camera fields of vision
    s.cameras.forEach(cam => {
      ctx.save();
      ctx.translate(cam.x, cam.y);

      // cone warning sweep lighting
      const grad = ctx.createRadialGradient(0, 0, 10, 0, 0, cam.fovRange);
      const beamColor = cam.isTriggered ? 'rgba(239, 68, 68, 0.45)' : 'rgba(234, 179, 8, 0.22)';
      grad.addColorStop(0, beamColor);
      grad.addColorStop(0.75, cam.isTriggered ? 'rgba(239, 68, 68, 0.15)' : 'rgba(234, 179, 8, 0.08)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, cam.fovRange, cam.angle - cam.fovAngle / 2, cam.angle + cam.fovAngle / 2);
      ctx.closePath();
      ctx.fill();

      // Sharp warning line boundary for security laser/beam path
      ctx.strokeStyle = cam.isTriggered ? 'rgba(239, 68, 68, 0.65)' : 'rgba(234, 179, 8, 0.4)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, cam.fovRange, cam.angle - cam.fovAngle / 2, cam.angle + cam.fovAngle / 2);
      ctx.closePath();
      ctx.stroke();

      // Camera body mounting
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2;
      ctx.stroke();

      // indicator LED lens blinker
      ctx.fillStyle = cam.isTriggered || Math.floor(Date.now() / 250) % 2 === 0 ? '#ef4444' : '#10b981';
      ctx.beginPath();
      ctx.arc(0, 0, 3, 0, Math.PI * 2);
      ctx.fill();

      // camera nozzle direction line
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(cam.angle) * 16, Math.sin(cam.angle) * 16);
      ctx.stroke();

      ctx.restore();
    });

    // 8. Render NPC vision cones (Flashlights) and characters
    s.npcs.forEach(npc => {
      ctx.save();
      
      // Draw Vision Light Cone Flashlight!
      const grad = ctx.createRadialGradient(npc.x, npc.y, 10, npc.x, npc.y, npc.fovRange);
      const isExtremeAlert = npc.alertLevel > 50;
      // Increased base opacity to make vision cone significantly more visible (0.35 yellow, 0.30 red)
      const lightCol = isExtremeAlert 
        ? `rgba(239, 68, 68, ${0.30 + npc.alertLevel / 250})` 
        : `rgba(253, 224, 71, ${0.35 + npc.alertLevel / 350})`;
      
      grad.addColorStop(0, lightCol);
      grad.addColorStop(0.75, isExtremeAlert ? 'rgba(239, 68, 68, 0.12)' : 'rgba(253, 224, 71, 0.15)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(npc.x, npc.y);
      ctx.arc(npc.x, npc.y, npc.fovRange, npc.angle - npc.fovAngle / 2, npc.angle + npc.fovAngle / 2);
      ctx.closePath();
      ctx.fill();

      // Draw explicit sharp boundary outlines of the flashlight cone (improves stealth UI visibility)
      ctx.strokeStyle = isExtremeAlert ? 'rgba(239, 68, 68, 0.7)' : 'rgba(234, 179, 8, 0.5)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(npc.x, npc.y);
      ctx.arc(npc.x, npc.y, npc.fovRange, npc.angle - npc.fovAngle / 2, npc.angle + npc.fovAngle / 2);
      ctx.closePath();
      ctx.stroke();

      // Draw little exclamation tag above head if suspicious
      if (npc.alertLevel > 0) {
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        const alertScale = npc.alertLevel / 100;
        ctx.arc(npc.x, npc.y - 32, 6 * alertScale + 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('！', npc.x, npc.y - 29);
      }

      // Translate context to NPC center to paint the sprite
      ctx.translate(npc.x, npc.y);
      ctx.rotate(npc.angle);

      // Character body layout
      if (npc.category === 'manager') { // Store Manager
        // coat suit
        ctx.fillStyle = '#0f172a'; // Deep formal suit jacket
        ctx.beginPath();
        ctx.arc(-3, 0, 13, 0, Math.PI * 2);
        ctx.fill();

        // arms side lines
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.strokeRect(-5, -11, 10, 22);

        // head and hair
        ctx.fillStyle = '#ffedd5'; // skin tone
        ctx.beginPath();
        ctx.arc(0, 0, 9, 0, Math.PI * 2);
        ctx.fill();

        // hair (neat glasses and bangs tie)
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.arc(-2, 0, 9, Math.PI * 0.5, Math.PI * 1.5);
        ctx.fill();

        // necktie
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.moveTo(4, -2);
        ctx.lineTo(8, -4);
        ctx.lineTo(8, 4);
        ctx.lineTo(4, 2);
        ctx.fill();

        // glasses lens bar
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(5, -6);
        ctx.lineTo(5, 6);
        ctx.stroke();
      } else { // Customer sprite
        ctx.fillStyle = '#bfdbfe'; // light teal customer casual jacket
        ctx.beginPath();
        ctx.arc(-2, 0, 12, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#fbcfe8'; // lighter customer bangs
        ctx.beginPath();
        ctx.arc(0, 0, 9, 0, Math.PI * 2);
        ctx.fill();

        // cute colored customer hat
        ctx.fillStyle = '#9333ea';
        ctx.fillRect(-6, -6, 8, 12);
      }

      ctx.restore();

      // NPC Mutter Text dialog bubble
      if (npc.mutterTimer > 0) {
        ctx.save();
        ctx.font = 'bold 9px sans-serif';
        const txtWidth = ctx.measureText(npc.mutterText).width;
        
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.fillRect(npc.x - txtWidth/2 - 6, npc.y - 48, txtWidth + 12, 16);
        
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 1;
        ctx.strokeRect(npc.x - txtWidth/2 - 6, npc.y - 48, txtWidth + 12, 16);

        ctx.fillStyle = '#fff';
        ctx.textAlign = 'center';
        ctx.fillText(npc.mutterText, npc.x, npc.y - 37);
        ctx.restore();
      }
    });

    // 9. Draw the player (The Invisible Man!)
    const p = s.player;
    ctx.save();
    ctx.translate(p.x, p.y);

    // Dynamic wave shimmer effect representing invisibility degree
    const shimmerRadius = p.radius + Math.sin(Date.now() / 150) * 2;
    
    // Gradient outline corresponding to visibility level
    const pGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, shimmerRadius);
    pGrad.addColorStop(0, `rgba(34, 211, 238, ${p.visibility * 0.18})`);
    pGrad.addColorStop(0.7, `rgba(14, 165, 233, ${p.visibility * 0.4})`);
    pGrad.addColorStop(1, `rgba(6, 182, 212, ${p.visibility + 0.15})`);

    // Draw waving circle body
    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.arc(0, 0, shimmerRadius, 0, Math.PI * 2);
    ctx.fill();

    // Floating sunglasses outline representing player position
    ctx.strokeStyle = `rgba(15, 23, 42, ${p.visibility + 0.3})`;
    ctx.lineWidth = 1.8;
    
    // Draw sunglasses vectors relative to face directions
    let glassesOffset = { x: 0, y: 0 };
    if (p.facing === 'up') glassesOffset = { x: 0, y: -7 };
    if (p.facing === 'down') glassesOffset = { x: 0, y: 7 };
    if (p.facing === 'left') glassesOffset = { x: -6, y: 0 };
    if (p.facing === 'right') glassesOffset = { x: 6, y: 0 };

    ctx.save();
    ctx.translate(glassesOffset.x, glassesOffset.y);
    
    // draw small dual cool shades
    ctx.fillStyle = `rgba(2, 6, 23, ${p.visibility + 0.1})`;
    // Left eye lens
    ctx.beginPath();
    ctx.arc(-4, 0, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Right eye lens
    ctx.beginPath();
    ctx.arc(4, 0, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // bridge line
    ctx.beginPath();
    ctx.moveTo(-2, 0);
    ctx.lineTo(2, 0);
    ctx.stroke();

    ctx.restore();

    // If player wet footstep counter active, show splash drops on feet
    if (s.wetFootstepCounter > 0) {
      ctx.fillStyle = '#06b6d4';
      ctx.beginPath();
      ctx.arc(-8, 10, 2.5, 0, Math.PI * 2);
      ctx.arc(8, 10, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // 10. Draw floating cargo box carried by player
    if (p.carryingItem) {
      ctx.save();
      // cargo physics slight tilt/bob wiggle animation
      const wiggleY = Math.sin(Date.now() / 150) * 2 - 14;
      const angleBob = Math.sin(Date.now() / 250) * 0.05;
      
      ctx.translate(p.x, p.y + wiggleY);
      ctx.rotate(angleBob);

      ctx.fillStyle = '#f59e0b'; // amber box
      ctx.fillRect(-10, -10, 20, 20);
      
      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-10, -10, 20, 20);

      // tape stripe
      ctx.fillStyle = p.carryingItem.color;
      ctx.fillRect(-10, -2, 20, 4);

      ctx.restore();
    }

    // 11. Particles Render
    s.particles.forEach(part => {
      ctx.fillStyle = part.color;
      ctx.globalAlpha = part.alpha;
      ctx.beginPath();
      ctx.arc(part.x, part.y, part.size, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1.0; // reset transparency

    // 12. Floating text render
    s.floatingTexts.forEach(ft => {
      ctx.fillStyle = ft.color;
      ctx.font = `bold ${ft.size}px sans-serif`;
      ctx.textAlign = 'center';
      
      // Shadow-like backing
      ctx.fillStyle = '#1e293b';
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);

      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    });
  };

  // Touch control helper pads
  const handleTouchMover = (dir: 'up' | 'down' | 'left' | 'right' | 'stop') => {
    const s = stateRef.current;
    
    // Simulate keyboard keys being held down
    const mapping = {
      up: 'arrowup',
      down: 'arrowdown',
      left: 'arrowleft',
      right: 'arrowright'
    };

    if (dir === 'stop') {
      s.keysPressed['arrowup'] = false;
      s.keysPressed['arrowdown'] = false;
      s.keysPressed['arrowleft'] = false;
      s.keysPressed['arrowright'] = false;
      return;
    }

    // reset others
    Object.values(mapping).forEach(k => { s.keysPressed[k] = false; });
    s.keysPressed[mapping[dir]] = true;
  };

  return (
    <div className="flex flex-col items-center bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl p-1.5 sm:p-2 w-full h-full justify-between select-none">
      {/* HUD Header Dashboard */}
      <div className="grid grid-cols-4 gap-1 w-full mb-1 bg-slate-950/90 p-1 sm:p-1.5 rounded-lg border border-slate-800/80 shrink-0 select-none">
        <div className="flex flex-col items-center">
          <span className="text-slate-400 text-[7px] sm:text-[8px] md:text-[9.5px] font-semibold leading-tight">⏰ 制限時間</span>
          <span className={`text-xs sm:text-sm md:text-base font-bold tracking-tight font-mono ${uiState.time <= 15 ? 'text-rose-500 animate-pulse' : 'text-slate-100'}`}>
            {uiState.time}<span className="text-[8px] sm:text-[9px] font-normal font-sans">秒</span>
          </span>
        </div>

        <div className="flex flex-col items-center">
          <span className="text-slate-400 text-[7px] sm:text-[8px] md:text-[9.5px] font-semibold leading-tight">📦 商品補充</span>
          <span className={`text-xs sm:text-sm md:text-base font-bold font-mono ${uiState.stockedCount >= uiState.quotaItems ? 'text-emerald-400' : 'text-amber-400'}`}>
            {uiState.stockedCount}<span className="text-slate-500 text-[9px]">/</span>{uiState.quotaItems}
          </span>
        </div>

        <div className="flex flex-col items-center">
          <span className="text-slate-400 text-[7px] sm:text-[8px] md:text-[9.5px] font-semibold leading-tight">🧹 床そうじ</span>
          <span className={`text-xs sm:text-sm md:text-base font-bold font-mono ${uiState.cleanedCount >= uiState.quotaCleaning ? 'text-emerald-400' : 'text-cyan-400'}`}>
            {uiState.cleanedCount}<span className="text-slate-500 text-[9px]">/</span>{uiState.quotaCleaning}
          </span>
        </div>

        <div className="flex flex-col items-center">
          <span className="text-slate-400 text-[7px] sm:text-[8px] md:text-[9.5px] font-semibold leading-tight">💰 給料</span>
          <span className="text-xs sm:text-sm md:text-base font-black text-yellow-400 font-mono">
            ¥{uiState.earnings.toLocaleString()}
          </span>
        </div>
      </div>

      {/* Main Board Area Wrapper - flexible layout fitting available height */}
      <div className="relative flex-1 min-h-[140px] max-h-[480px] w-full max-w-[800px] aspect-[8/5] bg-slate-950 rounded-xl overflow-hidden border border-slate-800 group shrink min-h-0 mx-auto">
        <canvas
          id="invisible-game-canvas"
          ref={canvasRef}
          width={CANVAS_WIDTH}
          height={CANVAS_HEIGHT}
          className="w-full h-full object-contain"
        />

        {/* Manager ALERT Meter Screen Overlay */}
        <div className="absolute top-1.5 sm:top-2 right-1.5 sm:right-2 bg-slate-955/90 backdrop-blur-md px-1.5 py-0.5 sm:px-2 sm:py-1 rounded-md border border-slate-805 flex items-center gap-1 sm:gap-1.5">
          <div className="flex flex-col items-end">
            <span className="text-[7.5px] sm:text-[8.5px] text-slate-400 font-bold tracking-wider leading-none">店長の警戒度</span>
            <div className="w-12 sm:w-16 h-1 bg-slate-800 rounded-full mt-0.5 overflow-hidden">
              <div 
                className={`h-full transition-all duration-100 ${
                  uiState.managerSuspicion > 75 ? 'bg-red-500 animate-pulse' :
                  uiState.managerSuspicion > 35 ? 'bg-amber-500' : 'bg-emerald-500'
                }`}
                style={{ width: `${uiState.managerSuspicion}%` }}
              />
            </div>
          </div>
          <span className={`text-[10px] sm:text-xs font-black font-mono ml-0.5 ${
            uiState.managerSuspicion > 75 ? 'text-red-500' :
            uiState.managerSuspicion > 35 ? 'text-amber-500' : 'text-emerald-400'
          }`}>
            {Math.round(uiState.managerSuspicion)}%
          </span>
        </div>

        {/* Floating current carrying tag indicators */}
        {uiState.carryingName && (
          <div className="absolute top-1.5 sm:top-2 left-1.5 sm:left-2 animate-bounce bg-blue-600 text-white font-bold text-[8px] sm:text-[10px] px-1.5 py-0.5 sm:px-2.5 sm:py-1 rounded-full shadow-md flex items-center gap-0.5 border border-blue-400/40">
            <Sparkle className="w-2.5 sm:w-3 h-2.5 sm:h-3 shrink-0" />
            荷物: {uiState.carryingName}
          </div>
        )}

        {/* Alert spotting flash screen overlay */}
        {uiState.isSpottedWarning && (
          <div className="absolute inset-0 pointer-events-none border sm:border-2 border-rose-600/70 animate-pulse z-10" />
        )}
      </div>

      {/* Action Controller Dashboard (Highly responsive, zero overflow space) */}
      <div className="w-full mt-1 sm:mt-1.5 grid grid-cols-1 md:grid-cols-12 gap-1.5 sm:gap-2 items-center shrink-0 select-none">
        
        {/* Keys instructions & Status tags (Show on PC for guide, hide on mobile to save vertical space) */}
        <div className="hidden md:block md:col-span-6 bg-slate-950 p-2 rounded-xl border border-slate-800/80 text-left h-full flex flex-col justify-center select-none font-sans">
          <h4 className="text-[9px] font-extrabold text-blue-400 tracking-wider mb-0.5">🎮 操作ガイド CONTROLS</h4>
          <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-[10px] text-slate-300">
            <div><span className="bg-slate-800 px-1 py-0.5 rounded text-white font-mono text-[9px] mr-1">W,A,S,D</span>移動</div>
            <div><span className="bg-slate-800 px-1 py-0.5 rounded text-white font-mono text-[9px] mr-1">E / Space</span>持つ・陳列</div>
            <div className="col-span-2 text-emerald-400 text-[9px]">※水たまりや埃の上にとどまると自動でおそうじします</div>
          </div>
        </div>

        {/* Tactical interactive Touch Controller (Compact & side-by-side, fits everything) */}
        <div className="md:col-span-6 w-full flex items-center justify-between bg-slate-950/70 p-1 sm:p-1.5 rounded-xl border border-slate-800 gap-2 select-none">
          
          {/* direction d-pad controller */}
          <div className="flex items-center gap-1.5 select-none animate-fade">
            <span className="text-[7.5px] text-slate-500 font-bold font-sans uppercase tracking-widest hidden sm:inline leading-none">MOVE</span>
            <div className="grid grid-cols-3 gap-0.5 w-16 sm:w-18 h-16 sm:h-18 relative select-none shrink-0">
              <div />
              <button 
                onMouseDown={() => handleTouchMover('up')} 
                onMouseUp={() => handleTouchMover('stop')}
                onTouchStart={() => handleTouchMover('up')} 
                onTouchEnd={() => handleTouchMover('stop')}
                className="bg-slate-800 hover:bg-slate-700 active:bg-slate-600 rounded flex items-center justify-center text-slate-200 border border-slate-705 shadow font-bold text-[10px] cursor-pointer select-none"
              >
                ▲
              </button>
              <div />

              <button 
                onMouseDown={() => handleTouchMover('left')} 
                onMouseUp={() => handleTouchMover('stop')}
                onTouchStart={() => handleTouchMover('left')} 
                onTouchEnd={() => handleTouchMover('stop')}
                className="bg-slate-800 hover:bg-slate-700 active:bg-slate-600 rounded flex items-center justify-center text-slate-200 border border-slate-705 shadow font-bold text-[10px] cursor-pointer select-none"
              >
                ◀
              </button>
              <div className="bg-slate-900 rounded border border-slate-800 flex items-center justify-center text-[6.5px] text-slate-500 font-mono uppercase select-none">
                PAD
              </div>
              <button 
                onMouseDown={() => handleTouchMover('right')} 
                onMouseUp={() => handleTouchMover('stop')}
                onTouchStart={() => handleTouchMover('right')} 
                onTouchEnd={() => handleTouchMover('stop')}
                className="bg-slate-800 hover:bg-slate-700 active:bg-slate-600 rounded flex items-center justify-center text-slate-200 border border-slate-705 shadow font-bold text-[10px] cursor-pointer select-none"
              >
                ▶
              </button>

              <div />
              <button 
                onMouseDown={() => handleTouchMover('down')} 
                onMouseUp={() => handleTouchMover('stop')}
                onTouchStart={() => handleTouchMover('down')} 
                onTouchEnd={() => handleTouchMover('stop')}
                className="bg-slate-800 hover:bg-slate-700 active:bg-slate-600 rounded flex items-center justify-center text-slate-200 border border-slate-705 shadow font-bold text-[10px] cursor-pointer select-none"
              >
                ▼
              </button>
              <div />
            </div>
          </div>

          {/* Inline Touch play guide details */}
          <div className="md:hidden text-left text-[8px] sm:text-[9px] text-slate-400 font-medium leading-tight max-w-[100px] sm:max-w-[120px] hidden sm:block font-sans">
            <span className="text-cyan-400 font-bold block">💡 遊び方</span>
            立ち止まると透明！ゴミに重なると自動でおそうじ。
          </div>

          {/* BIG ACTION BUTTON */}
          <div className="flex flex-col items-center justify-center shrink-0">
            <button
              onClick={handleActionTrigger}
              className="w-11 h-11 sm:w-12 sm:h-12 bg-cyan-600 hover:bg-cyan-500 active:bg-cyan-700 text-white rounded-full font-bold text-[8.5px] border border-cyan-400 flex flex-col items-center justify-center shadow-md cursor-pointer transform hover:scale-105 active:scale-95 transition-transform select-none"
            >
              <span className="font-extrabold tracking-wide uppercase leading-tight">ACTION</span>
              <span className="text-[7px] text-cyan-200 leading-none mt-0.5">E / Space</span>
            </button>
          </div>

        </div>
      </div>
    </div>
  );
}
