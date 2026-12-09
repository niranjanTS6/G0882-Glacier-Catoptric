(function (global) {
  'use strict';

  const LEARNING_CENTER_TOPICS = [
    {
      title: '1. The Law of Reflection (Optics)',
      body: 'When a light ray strikes a smooth mirror surface, the angle of incidence equals the angle of reflection, measured from the surface normal (the perpendicular line to the mirror).',
      diagram: 'Incident Angle (θi) = Reflected Angle (θr)   |   r = d - 2(d · n)n'
    },
    {
      title: '2. Parabolic Reflectors & Tilt Sensitivity',
      body: 'Tilting a parabolic reflector rotates its normal vector by Δθ. Because both the incoming and outgoing angles shift relative to the normal, the reflected beam swings by 2 × Δθ! Small mirror adjustments cause large downstream beam shifts over long distances.',
      diagram: 'Mirror Tilt (+10°)  ⇒  Reflected Sunlight Beam Rotates (+20°)'
    },
    {
      title: '3. Multi-Mirror Relays & Solar Receivers',
      body: 'By chaining multiple reflectors, sunlight can be guided around ice cliffs and through translucent crystal relays into solar receivers. Receivers convert concentrated photon energy over time to power glacier locks.',
      diagram: 'Sun ──▶ Mirror R1 ──▶ Mirror R2 ──▶ Crystal Relay ──▶ Receiver'
    },
    {
      title: '4. Magnetic Polarity (+ and −)',
      body: 'Every magnetic bridge block carries either a Positive (+) or Negative (−) pole. Opposite polarities (+ and −) attract and lock into stable pairs. Matching polarities (+ and +, or − and −) repel and create unstable, unsafe connections.',
      diagram: '[ + ] ⟷ [ − ]  ATTRACT (Stable)     |     [ + ] ◀✕▶ [ + ]  REPEL (Unstable)'
    },
    {
      title: '5. Alternating Bridge Networks & Alpine Hazards',
      body: 'Wide glacier crevasses require chained alternating polarity pairs (+ − + −). Moving snow cornices give a visual and audio warning before collapsing — plan reflector adjustments and crossings between hazard cycles.',
      diagram: 'Wide Span:  [ + ]──[ − ]──[ + ]──[ − ]   (Every neighbor pair must be opposite)'
    }
  ];

  const LEVELS = [
    {
      num: 1,
      name: 'First Reflection',
      difficulty: 'Easy / Tutorial',
      environment: 'Safe Glacier Training Basin',
      description: 'Learn how parabolic reflectors redirect sunlight and how opposite-polarity blocks form a stable crevasse bridge.',
      objective: '1. Tilt R1 to charge Receiver SR1.  2. Pair (+) and (−) blocks in the crevasse.  3. Cross to Exit.',
      timeLimit: null,
      spawn: { x: 85, y: 420 },
      exit: { x: 910, y: 420 },
      platforms: [
        { x1: 20, y1: 420, x2: 460, y2: 420 },
        { x1: 620, y1: 420, x2: 980, y2: 420 }
      ],
      blockerWalls: [],
      emitters: [
        { x: 120, y: 35, dir: { x: 130, y: 353 }, label: 'SUN' }
      ],
      reflectors: [
        { id: 'R1', label: 'R1', x: 250, y: 388, angle: -98, minAngle: -135, maxAngle: -20 }
      ],
      receivers: [
        {
          id: 'SR1',
          label: 'SR1',
          x: 770,
          y: 210,
          radius: 21,
          targetZoneRadius: 26,
          requiredDuration: 1.6,
          linkedDesc: 'Powers Crevasse Bridge B1 Anchors',
          hintText: 'Tilt R1 clockwise (S / Down or drag handle) until the beam hits SR1.'
        }
      ],
      bridges: [
        { id: 'B1', label: 'Bridge B1', x1: 460, x2: 620, y: 420, slotCount: 2, requiredReceiverId: 'SR1' }
      ],
      blocks: [
        { id: 'P1', label: 'P1', polarity: '+', x: 325, y: 404 },
        { id: 'N1', label: 'N1', polarity: '-', x: 400, y: 404 }
      ],
      hazards: [],
      tutorialSteps: [
        { tag: 'STEP 1/7 • SUNLIGHT', text: 'Observe the golden sunlight beam entering from the sky onto reflector R1.' },
        { tag: 'STEP 2/7 • PARABOLIC MIRROR', text: 'R1 is a parabolic reflector. Changing its tilt steers the reflected beam.' },
        { tag: 'STEP 3/7 • TILT REFLECTOR', text: 'Use W/S (or drag the handle behind R1) to tilt the mirror toward Receiver SR1.' },
        { tag: 'STEP 4/7 • CHARGE RECEIVER', text: 'Hold the sunlight beam on SR1 until its solar charge reaches 100%!' },
        { tag: 'STEP 5/7 • POLARITY BLOCKS', text: 'Great! SR1 powered the bridge anchors. Now note the (+) and (−) magnetic blocks.' },
        { tag: 'STEP 6/7 • CONNECT BRIDGE', text: 'Drag (+) and (−) blocks into the two crevasse slots (or press Q then E) to build a stable bridge.' },
        { tag: 'STEP 7/7 • CROSS CREVASSE', text: 'Bridge stable! Walk right with D / ArrowRight across the bridge to reach the Exit.' }
      ],
      learningSummary: [
        'What is reflection? Light bounces off a smooth surface such that the angle of incidence equals the angle of reflection (θi = θr).',
        'Mirror orientation: Tilting a reflector by θ rotates its normal by θ and redirects the reflected sunlight beam by 2θ.',
        'Opposite magnetic polarities: Positive (+) and Negative (−) poles attract and lock together to stabilize bridges.'
      ]
    },

    {
      num: 2,
      name: 'Split Sunlight',
      difficulty: 'Medium',
      environment: 'Dual-Lane Alpine Icefield',
      description: 'Power two separate receivers across two crevasses while timing your crossings around a moving snow cornice.',
      objective: 'Activate SR1 & SR2 before the solar window closes, build both stable bridges, and reach the exit.',
      timeLimit: 105,
      spawn: { x: 65, y: 430 },
      exit: { x: 925, y: 430 },
      platforms: [
        { x1: 20, y1: 430, x2: 300, y2: 430 },
        { x1: 440, y1: 430, x2: 660, y2: 430 },
        { x1: 800, y1: 430, x2: 980, y2: 430 }
      ],
      blockerWalls: [],
      emitters: [
        { x: 80, y: 35, dir: { x: 100, y: 361 }, label: 'SUN A' },
        { x: 910, y: 35, dir: { x: -345, y: 361 }, label: 'SUN B' }
      ],
      reflectors: [
        { id: 'R1', label: 'R1', x: 180, y: 396, angle: -102, minAngle: -140, maxAngle: -15 },
        { id: 'R2', label: 'R2', x: 565, y: 396, angle: -95, minAngle: -150, maxAngle: -10 }
      ],
      receivers: [
        {
          id: 'SR1',
          label: 'SR1',
          x: 470,
          y: 150,
          radius: 20,
          targetZoneRadius: 24,
          requiredDuration: 1.8,
          linkedDesc: 'Powers West Bridge B1',
          hintText: 'Align R1 (left plateau) upward-right toward SR1.'
        },
        {
          id: 'SR2',
          label: 'SR2',
          x: 840,
          y: 165,
          radius: 20,
          targetZoneRadius: 24,
          requiredDuration: 1.8,
          linkedDesc: 'Powers East Bridge B2',
          hintText: 'Press Q to select R2 (middle island) and aim Sun B toward SR2.'
        }
      ],
      bridges: [
        { id: 'B1', label: 'Bridge B1', x1: 300, x2: 440, y: 430, slotCount: 2, requiredReceiverId: 'SR1' },
        { id: 'B2', label: 'Bridge B2', x1: 660, x2: 800, y: 430, slotCount: 2, requiredReceiverId: 'SR2' }
      ],
      blocks: [
        { id: 'P1', label: 'P1', polarity: '+', x: 105, y: 414 },
        { id: 'N1', label: 'N1', polarity: '-', x: 245, y: 414 },
        { id: 'P2', label: 'P2', polarity: '+', x: 485, y: 414 },
        { id: 'N2', label: 'N2', polarity: '-', x: 618, y: 414 },
        { id: 'P3', label: 'P3', polarity: '+', x: 525, y: 372 }
      ],
      hazards: [
        { id: 'C1', x: 525, y: 42, width: 72, dropFloorY: 430, idleDuration: 5.2, warningDuration: 2.3, fallDuration: 1.0, initialDelay: 2.8 }
      ],
      learningSummary: [
        'Multiple reflectors: Independent mirror systems can capture different incoming sunlight rays to power separate sectors.',
        'Receiver activation: Keeping a beam centered in the alignment zone charges the receiver fastest before the solar window closes.'
      ]
    },

    {
      num: 3,
      name: 'The Frozen Mirror',
      difficulty: 'Medium',
      environment: 'Ancient Frozen Observatory',
      description: 'Redirect a single sunlight source through three mirrors and a crystal relay to awaken both observatory receivers.',
      objective: 'Chain R1 → R2 → Crystal SR1 → R3 → SR2, then build Bridge B1 and escape.',
      timeLimit: null,
      spawn: { x: 80, y: 440 },
      exit: { x: 920, y: 440 },
      platforms: [
        { x1: 20, y1: 440, x2: 520, y2: 440 },
        { x1: 700, y1: 440, x2: 980, y2: 440 }
      ],
      blockerWalls: [
        { x: 412, y: 174, w: 36, h: 10 },
        { x: 834, y: 174, w: 46, h: 10 }
      ],
      emitters: [
        { x: 90, y: 40, dir: { x: 80, y: 366 }, label: 'PRIMARY SUN' }
      ],
      reflectors: [
        { id: 'R1', label: 'R1', x: 170, y: 406, angle: -95, minAngle: -135, maxAngle: -25 },
        { id: 'R2', label: 'R2', x: 430, y: 145, angle: 35, minAngle: 15, maxAngle: 120 },
        { id: 'R3', label: 'R3', x: 840, y: 145, angle: 115, minAngle: 95, maxAngle: 175 }
      ],
      receivers: [
        {
          id: 'SR1',
          label: 'SR1 Relay',
          x: 640,
          y: 145,
          radius: 20,
          targetZoneRadius: 24,
          requiredDuration: 1.7,
          isRelayCrystal: true,
          linkedDesc: 'Translucent Crystal Collector (transmits light to R3)',
          hintText: 'Bounce light from R1 up to R2, then horizontally across through Crystal SR1 toward R3!'
        },
        {
          id: 'SR2',
          label: 'SR2',
          x: 715,
          y: 340,
          radius: 21,
          targetZoneRadius: 24,
          requiredDuration: 1.9,
          linkedDesc: 'Powers Observatory Bridge B1',
          hintText: 'Aim R3 down-left onto Receiver SR2.'
        }
      ],
      bridges: [
        { id: 'B1', label: 'Bridge B1', x1: 520, x2: 700, y: 440, slotCount: 2, requiredReceiverId: 'SR2' }
      ],
      blocks: [
        { id: 'P1', label: 'P1', polarity: '+', x: 280, y: 424 },
        { id: 'N1', label: 'N1', polarity: '-', x: 355, y: 424 },
        { id: 'P2', label: 'P2', polarity: '+', x: 435, y: 424 }
      ],
      hazards: [
        { id: 'C1', x: 470, y: 42, width: 68, dropFloorY: 440, idleDuration: 5.5, warningDuration: 2.3, fallDuration: 1.0, initialDelay: 3.0 }
      ],
      learningSummary: [
        'Light travel between mirrors: Each reflector treats the incoming reflected beam as its new incident ray.',
        'Compound reflection angles: Adjusting an upstream mirror changes where light strikes the next mirror, multiplying downstream aim shifts.'
      ]
    },

    {
      num: 4,
      name: 'Polarity Challenge',
      difficulty: 'Hard',
      environment: 'Glacier Canyon Network',
      description: 'Construct multi-pair alternating polarity bridges across a wide canyon while solving three mirror alignments under snow cornice cycles.',
      objective: 'Activate SR1 & SR2, pair alternating (+ / −) blocks across B1 (2 slots) & B2 (4 slots), and cross safely.',
      timeLimit: 135,
      spawn: { x: 60, y: 440 },
      exit: { x: 930, y: 440 },
      platforms: [
        { x1: 20, y1: 440, x2: 220, y2: 440 },
        { x1: 360, y1: 440, x2: 540, y2: 440 },
        { x1: 780, y1: 440, x2: 980, y2: 440 }
      ],
      blockerWalls: [
        { x: 432, y: 159, w: 36, h: 10 }
      ],
      emitters: [
        { x: 75, y: 35, dir: { x: 75, y: 371 }, label: 'SUN 1' },
        { x: 925, y: 35, dir: { x: -475, y: 371 }, label: 'SUN 2' }
      ],
      reflectors: [
        { id: 'R1', label: 'R1', x: 150, y: 406, angle: -92, minAngle: -135, maxAngle: -20 },
        { id: 'R2', label: 'R2', x: 450, y: 130, angle: 38, minAngle: 15, maxAngle: 120 },
        { id: 'R3', label: 'R3', x: 450, y: 406, angle: -80, minAngle: -130, maxAngle: 5 }
      ],
      receivers: [
        {
          id: 'SR1',
          label: 'SR1',
          x: 730,
          y: 130,
          radius: 20,
          targetZoneRadius: 23,
          requiredDuration: 1.9,
          linkedDesc: 'Powers West Canyon Bridge B1',
          hintText: 'Bounce SUN 1 from R1 up to R2, then horizontally right to SR1.'
        },
        {
          id: 'SR2',
          label: 'SR2',
          x: 840,
          y: 240,
          radius: 20,
          targetZoneRadius: 23,
          requiredDuration: 1.9,
          linkedDesc: 'Powers Wide Canyon Bridge B2',
          hintText: 'Aim R3 (middle island) to redirect SUN 2 up-right to SR2.'
        }
      ],
      bridges: [
        { id: 'B1', label: 'Bridge B1', x1: 220, x2: 360, y: 440, slotCount: 2, requiredReceiverId: 'SR1' },
        { id: 'B2', label: 'Wide Bridge B2', x1: 540, x2: 780, y: 440, slotCount: 4, requiredReceiverId: 'SR2' }
      ],
      blocks: [
        { id: 'P1', label: 'P1', polarity: '+', x: 80, y: 424 },
        { id: 'N1', label: 'N1', polarity: '-', x: 190, y: 424 },
        { id: 'P2', label: 'P2', polarity: '+', x: 388, y: 424 },
        { id: 'N2', label: 'N2', polarity: '-', x: 506, y: 424 },
        { id: 'P3', label: 'P3', polarity: '+', x: 388, y: 372 },
        { id: 'N3', label: 'N3', polarity: '-', x: 506, y: 372 },
        { id: 'P4', label: 'P4', polarity: '+', x: 825, y: 424 },
        { id: 'N4', label: 'N4', polarity: '-', x: 890, y: 424 }
      ],
      hazards: [
        { id: 'C1', x: 410, y: 42, width: 68, dropFloorY: 440, idleDuration: 4.5, warningDuration: 2.2, fallDuration: 1.0, initialDelay: 2.2 },
        { id: 'C2', x: 845, y: 42, width: 68, dropFloorY: 440, idleDuration: 4.8, warningDuration: 2.2, fallDuration: 1.0, initialDelay: 4.0 }
      ],
      learningSummary: [
        'Magnetic attraction: Opposite poles (+ and −) align field lines and pull together into low-energy stable bonds.',
        'Magnetic repulsion: Matching poles (+/+ or −/−) push apart, creating gaps and structural instability.',
        'Bridge stability: Multi-segment spans require unbroken alternating polarity chains (+ − + −) so every joint attracts.'
      ]
    },

    {
      num: 5,
      name: 'The Glacier Master',
      difficulty: 'Hard / Final Challenge',
      environment: 'Central Solar Mountain Facility',
      description: 'Synchronize four parabolic reflectors, three solar receivers, three polarity bridges, and rapid cornice hazards to conquer the summit.',
      objective: 'Synchronize SR1, SR2 & SR3 on the Central Tower, stabilize all 3 bridges, and reach the Summit Portal.',
      timeLimit: 165,
      spawn: { x: 52, y: 450 },
      exit: { x: 938, y: 450 },
      platforms: [
        { x1: 15, y1: 450, x2: 165, y2: 450 },
        { x1: 285, y1: 450, x2: 430, y2: 450 },
        { x1: 550, y1: 450, x2: 695, y2: 450 },
        { x1: 875, y1: 450, x2: 985, y2: 450 }
      ],
      blockerWalls: [
        { x: 342, y: 204, w: 36, h: 10 },
        { x: 342, y: 344, w: 36, h: 10 }
      ],
      emitters: [
        { x: 60, y: 30, dir: { x: 55, y: 386 }, label: 'WEST SUN' },
        { x: 940, y: 30, dir: { x: -300, y: 386 }, label: 'EAST SUN' }
      ],
      reflectors: [
        { id: 'R1', label: 'R1', x: 115, y: 416, angle: -108, minAngle: -140, maxAngle: -25 },
        { id: 'R2', label: 'R2', x: 360, y: 175, angle: 35, minAngle: 10, maxAngle: 120 },
        { id: 'R3', label: 'R3', x: 640, y: 416, angle: -70, minAngle: -155, maxAngle: -35 },
        { id: 'R4', label: 'R4', x: 360, y: 315, angle: -45, minAngle: -60, maxAngle: 45 }
      ],
      receivers: [
        {
          id: 'SR1',
          label: 'SR1 Relay',
          x: 490,
          y: 175,
          radius: 17,
          targetZoneRadius: 20,
          requiredDuration: 2.0,
          isRelayCrystal: true,
          linkedDesc: 'Central Tower Crystal (powers B1 & passes to SR2)',
          hintText: 'Bounce WEST SUN via R1 → R2 → horizontally through SR1 toward SR2.'
        },
        {
          id: 'SR2',
          label: 'SR2',
          x: 640,
          y: 175,
          radius: 17,
          targetZoneRadius: 20,
          requiredDuration: 2.0,
          linkedDesc: 'Powers Central Bridge B2',
          hintText: 'Continue the R1 → R2 → SR1 beam horizontally right into SR2.'
        },
        {
          id: 'SR3',
          label: 'SR3',
          x: 490,
          y: 265,
          radius: 17,
          targetZoneRadius: 20,
          requiredDuration: 2.1,
          linkedDesc: 'Powers Summit Span Bridge B3',
          hintText: 'Bounce EAST SUN via R3 → R4 → SR3 on the Central Solar Tower.'
        }
      ],
      bridges: [
        { id: 'B1', label: 'Bridge B1', x1: 165, x2: 285, y: 450, slotCount: 2, requiredReceiverId: 'SR1' },
        { id: 'B2', label: 'Bridge B2', x1: 430, x2: 550, y: 450, slotCount: 2, requiredReceiverId: 'SR2' },
        { id: 'B3', label: 'Summit B3', x1: 695, x2: 875, y: 450, slotCount: 4, requiredReceiverId: 'SR3' }
      ],
      blocks: [
        { id: 'P1', label: 'P1', polarity: '+', x: 68, y: 434 },
        { id: 'N1', label: 'N1', polarity: '-', x: 142, y: 434 },
        { id: 'P2', label: 'P2', polarity: '+', x: 318, y: 434 },
        { id: 'N2', label: 'N2', polarity: '-', x: 396, y: 434 },
        { id: 'P3', label: 'P3', polarity: '+', x: 580, y: 434 },
        { id: 'N3', label: 'N3', polarity: '-', x: 668, y: 434 },
        { id: 'P4', label: 'P4', polarity: '+', x: 580, y: 386 },
        { id: 'N4', label: 'N4', polarity: '-', x: 668, y: 386 },
        { id: 'P5', label: 'P5', polarity: '+', x: 356, y: 392 }
      ],
      hazards: [
        { id: 'C1', x: 325, y: 42, width: 66, dropFloorY: 450, idleDuration: 3.8, warningDuration: 1.9, fallDuration: 0.95, initialDelay: 2.0 },
        { id: 'C2', x: 590, y: 42, width: 66, dropFloorY: 450, idleDuration: 3.6, warningDuration: 1.9, fallDuration: 0.95, initialDelay: 3.4 },
        { id: 'C3', x: 905, y: 42, width: 60, dropFloorY: 450, idleDuration: 4.0, warningDuration: 1.9, fallDuration: 0.95, initialDelay: 4.5 }
      ],
      learningSummary: [
        'Combining optics and polarity: Solar receivers convert light into electrical energy that energizes magnetic bridge anchors.',
        'Systems planning: Tracing light paths from target backward to source and organizing alternating polarity pairs (+ −) solves complex multi-stage puzzles.'
      ]
    }
  ];

  global.GC = global.GC || {};
  global.GC.LEVELS = LEVELS;
  global.GC.LEARNING_CENTER_TOPICS = LEARNING_CENTER_TOPICS;
})(window);
