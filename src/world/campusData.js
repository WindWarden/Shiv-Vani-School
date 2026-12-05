export const FLOOR_HEIGHT = 4.2;
export const FLOOR_Y = [0, 4.2, 8.4, 12.6];
export const FLOOR_NAMES = ['Ground Floor', '1st Floor', '2nd Floor', '3rd Floor (Top)'];
export const SLAB_THICKNESS = 0.22;
export const WALL_HEIGHT = FLOOR_HEIGHT - SLAB_THICKNESS;

export const CAMPUS_BOUNDS = {
  minX: -32,
  maxX: 32,
  minZ: -29,
  maxZ: 29,
  courtyard: { x1: -14, z1: -12, x2: 14, z2: 12 }
};

export const TELEPORT_POINTS = {
  gate: { x: -7.5, y: 0, z: 34.5, yaw: 0, label: 'Main Gate (Street Frontage)' },
  breezeway: { x: -7.5, y: 0, z: 22.0, yaw: 0, label: 'Entry Breezeway Tunnel' },
  courtyard: { x: 0, y: 0, z: 0, yaw: Math.PI * 0.75, label: 'Central Courtyard' },
  stage: { x: 7.5, y: 0.95, z: 12.5, yaw: Math.PI, label: 'Assembly Stage & Canopy' },
  auditorium: { x: 8.0, y: 12.6, z: 20.5, yaw: Math.PI * 0.5, label: 'Top-Floor Auditorium (350 Seats)' },
  admin: { x: -1.2, y: 0, z: 18.2, yaw: 0, label: 'Ground-Floor Admin Zone' },
  cafeteria: { x: -24.0, y: 0, z: 22.5, yaw: Math.PI, label: 'Cafeteria & Medical Clinic' },
  music: { x: 24.5, y: 0, z: -6.0, yaw: -Math.PI * 0.5, label: 'Music Centre, Art & NCC' },
  jrlib: { x: 10.0, y: 0, z: -22.5, yaw: 0, label: 'Junior Library (Pre-School–V)' },
  complab: { x: -18.0, y: 4.2, z: -22.5, yaw: 0, label: 'Computer Labs 1 & 2 (F1)' },
  conference: { x: -6.0, y: 4.2, z: 22.5, yaw: 0, label: '50-Seat Conference Room (F1)' },
  scilabs: { x: -24.5, y: 8.4, z: -2.0, yaw: Math.PI * 0.5, label: 'Physics & Chemistry Labs (F2)' },
  biolabs: { x: 24.5, y: 8.4, z: -2.0, yaw: -Math.PI * 0.5, label: 'Biology & Bio-Tech Labs (F2)' },
  srlib: { x: -4.0, y: 8.4, z: 22.5, yaw: 0, label: 'Senior Library & Future Skill Lab (F2)' },
  classrooms_f3: { x: 0, y: 12.6, z: -13.5, yaw: 0, label: 'Class XI–XII Senior Wing (F3)' },
  rooftop: { x: 11.5, y: 16.8, z: 13.5, yaw: 0.4, label: 'Open Rooftop Terrace (F4)' }
};

function makeClassrooms(specs) {
  return specs;
}

export function buildCampusRooms() {
  const rooms = [];
  let classIdx = 1;

  const addRoom = (room) => {
    rooms.push(room);
  };

  const addClassroom = (floor, code, name, wing, bounds, doorSide, tier) => {
    const idx = classIdx++;
    addRoom({
      id: `C${String(idx).padStart(2, '0')}`,
      code,
      name,
      category: 'classroom',
      tier, // 'junior' | 'middle' | 'senior'
      floor,
      wing,
      bounds,
      doorSide,
      description: `Air-conditioned Tata ClassEdge Smart Classroom (${name}) with interactive smart whiteboard, teacher podium, ceiling fans, wall AC unit, and CCTV.`
    });
  };

  // =========================================================
  // FLOOR 0 (GROUND FLOOR) — 21 Classrooms (Nursery to V)
  // =========================================================
  // West Front (X: -23.5..-17.0, Z: -15.0..+3.0 -> 3 rooms of 6.0m)
  addClassroom(0, 'G-01', 'Nursery A (Bal Vatika)', 'West Wing', { x1: -23.5, z1: -15.0, x2: -17.0, z2: -9.0 }, 'E', 'junior');
  addClassroom(0, 'G-02', 'Nursery B (Bal Vatika)', 'West Wing', { x1: -23.5, z1: -9.0, x2: -17.0, z2: -3.0 }, 'E', 'junior');
  addClassroom(0, 'G-03', 'LKG - A', 'West Wing', { x1: -23.5, z1: -3.0, x2: -17.0, z2: 3.0 }, 'E', 'junior');

  // West Back (X: -32.0..-25.5, Z: -23.5..+2.5 -> 4 rooms of 6.5m)
  addClassroom(0, 'G-04', 'LKG - B', 'West Wing', { x1: -32.0, z1: -23.5, x2: -25.5, z2: -17.0 }, 'E', 'junior');
  addClassroom(0, 'G-05', 'UKG - A', 'West Wing', { x1: -32.0, z1: -17.0, x2: -25.5, z2: -10.5 }, 'E', 'junior');
  addClassroom(0, 'G-06', 'UKG - B', 'West Wing', { x1: -32.0, z1: -10.5, x2: -25.5, z2: -4.0 }, 'E', 'junior');
  addClassroom(0, 'G-07', 'Class I - A', 'West Wing', { x1: -32.0, z1: -4.0, x2: -25.5, z2: 2.5 }, 'E', 'junior');

  // North Front (Z: -21.5..-15.0, split around Back-Gate Underpass X: -3..+3)
  addClassroom(0, 'G-08', 'Class I - B', 'North Wing', { x1: -17.0, z1: -21.5, x2: -10.0, z2: -15.0 }, 'S', 'junior');
  addClassroom(0, 'G-09', 'Class I - C', 'North Wing', { x1: -10.0, z1: -21.5, x2: -3.0, z2: -15.0 }, 'S', 'junior');
  addClassroom(0, 'G-10', 'Class I - D', 'North Wing', { x1: 3.0, z1: -21.5, x2: 10.0, z2: -15.0 }, 'S', 'junior');
  addClassroom(0, 'G-11', 'Class II - A', 'North Wing', { x1: 10.0, z1: -21.5, x2: 17.0, z2: -15.0 }, 'S', 'junior');

  // North Back Left (X: -32.0..-3.0, Z: -29.0..-23.5 -> 4 rooms of 7.25m)
  addClassroom(0, 'G-12', 'Class II - B', 'North Wing', { x1: -32.0, z1: -29.0, x2: -24.75, z2: -23.5 }, 'S', 'junior');
  addClassroom(0, 'G-13', 'Class II - C', 'North Wing', { x1: -24.75, z1: -29.0, x2: -17.5, z2: -23.5 }, 'S', 'junior');
  addClassroom(0, 'G-14', 'Class II - D', 'North Wing', { x1: -17.5, z1: -29.0, x2: -10.25, z2: -23.5 }, 'S', 'junior');
  addClassroom(0, 'G-15', 'Class III - A', 'North Wing', { x1: -10.25, z1: -29.0, x2: -3.0, z2: -23.5 }, 'S', 'junior');

  // North Back Right (X: +3.0..+32.0, Z: -29.0..-23.5)
  addRoom({
    id: 'LIB-JR',
    code: 'G-LIB',
    name: 'Junior Library (Pre-School–V)',
    category: 'library',
    floor: 0,
    wing: 'North Wing',
    bounds: { x1: 3.0, z1: -29.0, x2: 17.5, z2: -23.5 },
    doorSide: 'S',
    description: 'Junior Wing Library with picture books, story shelves, reading tables, and computerized issue/return counter.'
  });
  addClassroom(0, 'G-16', 'Class III - B', 'North Wing', { x1: 17.5, z1: -29.0, x2: 24.75, z2: -23.5 }, 'S', 'junior');
  addClassroom(0, 'G-17', 'Class III - C', 'North Wing', { x1: 24.75, z1: -29.0, x2: 32.0, z2: -23.5 }, 'S', 'junior');

  // East Front (X: +17.0..+23.5, Z: -15.0..+11.5)
  addClassroom(0, 'G-18', 'Class III - D', 'East Wing', { x1: 17.0, z1: -15.0, x2: 23.5, z2: -8.5 }, 'W', 'junior');
  addClassroom(0, 'G-19', 'Class IV - A', 'East Wing', { x1: 17.0, z1: -8.5, x2: 23.5, z2: -2.0 }, 'W', 'junior');
  addRoom({
    id: 'ART-ROOM',
    code: 'G-ART',
    name: 'Art & Crafts Room',
    category: 'special',
    subType: 'art',
    floor: 0,
    wing: 'East Wing',
    bounds: { x1: 17.0, z1: -2.0, x2: 23.5, z2: 4.75 },
    doorSide: 'W',
    description: 'Painting easels, art tables, pottery & clay craft shelves, and student artwork display boards.'
  });
  addRoom({
    id: 'NCC-ZONE',
    code: 'G-NCC',
    name: 'NCC & House Activity Zone',
    category: 'special',
    subType: 'ncc',
    floor: 0,
    wing: 'East Wing',
    bounds: { x1: 17.0, z1: 4.75, x2: 23.5, z2: 11.5 },
    doorSide: 'W',
    description: 'NCC drill equipment & cadet boards plus 4 School House displays: Aravali (Red), Nilgiri (Green), Shivalik (Blue), Vindhyachal (Yellow).'
  });

  // East Back (X: +25.5..+32.0, Z: -23.5..+17.5)
  addClassroom(0, 'G-20', 'Class IV - B', 'East Wing', { x1: 25.5, z1: -23.5, x2: 32.0, z2: -17.0 }, 'W', 'junior');
  const musicRooms = [
    { id: 'MUS-GUITAR', code: 'M-01', name: 'Music Room: Guitar Studio', subType: 'guitar', z1: -17.0, z2: -13.5 },
    { id: 'MUS-SITAR', code: 'M-02', name: 'Music Room: Sitar Classical', subType: 'sitar', z1: -13.5, z2: -10.0 },
    { id: 'MUS-TABLA', code: 'M-03', name: 'Music Room: Tabla Percussion', subType: 'tabla', z1: -10.0, z2: -6.5 },
    { id: 'MUS-DANCE', code: 'M-04', name: 'Dance Studio (Mirrored Wall)', subType: 'dance', z1: -6.5, z2: -3.0 },
    { id: 'MUS-VOCAL', code: 'M-05', name: 'Music Room: Vocal & Harmonium', subType: 'vocal', z1: -3.0, z2: 0.5 },
    { id: 'MUS-BAND', code: 'M-06', name: 'School Band (Brass & Bagpipe)', subType: 'band', z1: 0.5, z2: 4.0 }
  ];
  for (const mr of musicRooms) {
    addRoom({
      id: mr.id,
      code: mr.code,
      name: mr.name,
      category: 'music',
      subType: mr.subType,
      floor: 0,
      wing: 'East Wing (Music Centre)',
      bounds: { x1: 25.5, z1: mr.z1, x2: 32.0, z2: mr.z2 },
      doorSide: 'W',
      description: `Acoustic Music Centre room equipped for ${mr.name.replace('Music Room: ', '')}.`
    });
  }
  addClassroom(0, 'G-21', 'Class IV - C', 'East Wing', { x1: 25.5, z1: 4.0, x2: 32.0, z2: 10.75 }, 'W', 'junior');
  addClassroom(0, 'G-22', 'Class IV - D', 'East Wing', { x1: 25.5, z1: 10.75, x2: 32.0, z2: 17.5 }, 'W', 'junior');

  // Ground SE Washrooms (X: +20.0..+32.0, Z: +17.5..+29.0 -> 9 Girls + 5 Boys)
  addRoom({
    id: 'WC-G0',
    code: 'G-WC-G',
    name: "Girls' Washroom (Ground — 9 Toilets)",
    category: 'washroom',
    gender: 'girls',
    toilets: 9,
    floor: 0,
    wing: 'South-East Wing',
    bounds: { x1: 20.0, z1: 17.5, x2: 26.0, z2: 29.0 },
    doorSide: 'N',
    description: "Ground Floor Girls' Washroom with 9 stalls, mirrors, and handwash sinks."
  });
  addRoom({
    id: 'WC-B0',
    code: 'G-WC-B',
    name: "Boys' Washroom (Ground — 5 Toilets)",
    category: 'washroom',
    gender: 'boys',
    toilets: 5,
    floor: 0,
    wing: 'South-East Wing',
    bounds: { x1: 26.0, z1: 17.5, x2: 32.0, z2: 29.0 },
    doorSide: 'N',
    description: "Ground Floor Boys' Washroom with 5 stalls, urinals, and washbasins."
  });

  // South Wing Ground: Cafeteria, Medical Clinic, Admin Zone
  addRoom({
    id: 'CAFETERIA',
    code: 'G-CAFE',
    name: 'School Cafeteria & Canteen',
    category: 'cafeteria',
    floor: 0,
    wing: 'South-West Wing',
    bounds: { x1: -32.0, z1: 21.5, x2: -17.0, z2: 29.0 },
    doorSide: 'N',
    description: 'Serving counter, healthy menu board (fruits, sandwiches, fresh juices), and student dining tables.'
  });
  addRoom({
    id: 'MEDICAL-CLINIC',
    code: 'G-MED',
    name: 'Medical Clinic & Infirmary',
    category: 'clinic',
    floor: 0,
    wing: 'South Wing',
    bounds: { x1: -17.0, z1: 15.0, x2: -10.5, z2: 29.0 },
    doorSide: 'N',
    description: 'Doctor & nurse desks, examination bed, first-aid cabinets, and tetanus/medical supply station.'
  });
  addRoom({
    id: 'ADMIN-RECEPTION',
    code: 'G-ADM1',
    name: 'Reception & Gate-Pass Desk',
    category: 'admin',
    subType: 'reception',
    floor: 0,
    wing: 'South Admin Wing',
    bounds: { x1: -4.5, z1: 15.0, x2: 2.0, z2: 21.5 },
    doorSide: 'N',
    description: 'Main foyer behind the Ground Assembly Stage double glass doors with visitor reception & gate-pass desk.'
  });
  addRoom({
    id: 'ADMIN-PRINCIPAL',
    code: 'G-ADM2',
    name: "Principal's Office",
    category: 'admin',
    subType: 'principal',
    floor: 0,
    wing: 'South Admin Wing',
    bounds: { x1: 2.0, z1: 15.0, x2: 8.0, z2: 21.5 },
    doorSide: 'S',
    description: "Principal's executive desk, visitor chairs, trophy cabinet, and school governance records."
  });
  addRoom({
    id: 'ADMIN-STAFF',
    code: 'G-ADM3',
    name: 'Senior Staff Room',
    category: 'admin',
    subType: 'staff',
    floor: 0,
    wing: 'South Admin Wing',
    bounds: { x1: 8.0, z1: 15.0, x2: 14.0, z2: 21.5 },
    doorSide: 'S',
    description: 'Faculty workstations, pigeonhole lockers, lesson planning tables, and tea counter.'
  });
  addRoom({
    id: 'ADMIN-FEE',
    code: 'G-ADM4',
    name: 'Fee Deposit Counter',
    category: 'admin',
    subType: 'fee',
    floor: 0,
    wing: 'South Admin Wing',
    bounds: { x1: -4.5, z1: 23.5, x2: 4.5, z2: 29.0 },
    doorSide: 'N',
    description: 'Accounts and Fee Deposit window with parent waiting bench and receipt computers.'
  });
  addRoom({
    id: 'ADMIN-TRANSPORT',
    code: 'G-ADM5',
    name: 'Transport Incharge Office',
    category: 'admin',
    subType: 'transport',
    floor: 0,
    wing: 'South Admin Wing',
    bounds: { x1: 4.5, z1: 23.5, x2: 14.0, z2: 29.0 },
    doorSide: 'N',
    description: 'Bus route map board, fleet GPS console, and transport coordinator desk.'
  });

  // =========================================================
  // FLOOR 1 (1ST FLOOR) — 17 Classrooms + 4 Labs + Conference + Washrooms
  // =========================================================
  // North Front (X: -17..+17 -> 5 rooms of 6.8m)
  addClassroom(1, '101', 'Class V - A', 'North Wing', { x1: -17.0, z1: -21.5, x2: -10.2, z2: -15.0 }, 'S', 'junior');
  addClassroom(1, '102', 'Class V - B', 'North Wing', { x1: -10.2, z1: -21.5, x2: -3.4, z2: -15.0 }, 'S', 'junior');
  addClassroom(1, '103', 'Class V - C', 'North Wing', { x1: -3.4, z1: -21.5, x2: 3.4, z2: -15.0 }, 'S', 'junior');
  addClassroom(1, '104', 'Class V - D', 'North Wing', { x1: 3.4, z1: -21.5, x2: 10.2, z2: -15.0 }, 'S', 'junior');
  addClassroom(1, '105', 'Class VI - A', 'North Wing', { x1: 10.2, z1: -21.5, x2: 17.0, z2: -15.0 }, 'S', 'middle');

  // North Back (X: -32..+32 -> Comp Lab 1 [11m], Comp Lab 2 [11m], 6 classrooms [7m each])
  addRoom({
    id: 'LAB-COMP1',
    code: '1-CL1',
    name: 'Computer Lab 1 (42 PCs)',
    category: 'lab',
    labType: 'computer',
    floor: 1,
    wing: 'North Wing',
    bounds: { x1: -32.0, z1: -29.0, x2: -21.0, z2: -23.5 },
    doorSide: 'S',
    description: '42 desktop PCs arranged in rows on computer desks with smart projector and central server.'
  });
  addRoom({
    id: 'LAB-COMP2',
    code: '1-CL2',
    name: 'Computer Lab 2 (42 PCs)',
    category: 'lab',
    labType: 'computer',
    floor: 1,
    wing: 'North Wing',
    bounds: { x1: -21.0, z1: -29.0, x2: -10.0, z2: -23.5 },
    doorSide: 'S',
    description: '42 desktop PCs for coding, CBSE IT curriculum, and digital assessments.'
  });
  addClassroom(1, '106', 'Class VI - B', 'North Wing', { x1: -10.0, z1: -29.0, x2: -3.0, z2: -23.5 }, 'S', 'middle');
  addClassroom(1, '107', 'Class VI - C', 'North Wing', { x1: -3.0, z1: -29.0, x2: 4.0, z2: -23.5 }, 'S', 'middle');
  addClassroom(1, '108', 'Class VI - D', 'North Wing', { x1: 4.0, z1: -29.0, x2: 11.0, z2: -23.5 }, 'S', 'middle');
  addClassroom(1, '109', 'Class VII - A', 'North Wing', { x1: 11.0, z1: -29.0, x2: 18.0, z2: -23.5 }, 'S', 'middle');
  addClassroom(1, '110', 'Class VII - B', 'North Wing', { x1: 18.0, z1: -29.0, x2: 25.0, z2: -23.5 }, 'S', 'middle');
  addClassroom(1, '111', 'Class VII - C', 'North Wing', { x1: 25.0, z1: -29.0, x2: 32.0, z2: -23.5 }, 'S', 'middle');

  // West Front (Z: -15..+15 -> 4 classrooms of 7.5m)
  addClassroom(1, '112', 'Class VII - D', 'West Wing', { x1: -23.5, z1: -15.0, x2: -17.0, z2: -7.5 }, 'E', 'middle');
  addClassroom(1, '113', 'Class VII - E', 'West Wing', { x1: -23.5, z1: -7.5, x2: -17.0, z2: 0.0 }, 'E', 'middle');
  addClassroom(1, '114', 'Class VIII - A', 'West Wing', { x1: -23.5, z1: 0.0, x2: -17.0, z2: 7.5 }, 'E', 'middle');
  addClassroom(1, '115', 'Class VIII - B', 'West Wing', { x1: -23.5, z1: 7.5, x2: -17.0, z2: 15.0 }, 'E', 'middle');

  // West Back (Z: -23.5..+21.5 -> Math Lab [9.5m], Geo Lab [9.5m], 2 classrooms [6.5m each], Reading/Exam Room)
  addRoom({
    id: 'LAB-MATH',
    code: '1-MATH',
    name: 'Mathematics Lab',
    category: 'lab',
    labType: 'math',
    floor: 1,
    wing: 'West Wing',
    bounds: { x1: -32.0, z1: -23.5, x2: -25.5, z2: -14.0 },
    doorSide: 'E',
    description: '3D geometric models, abacus & theorem boards, math games, and puzzle tables.'
  });
  addRoom({
    id: 'LAB-GEO',
    code: '1-GEO',
    name: 'Geography Lab',
    category: 'lab',
    labType: 'geography',
    floor: 1,
    wing: 'West Wing',
    bounds: { x1: -32.0, z1: -14.0, x2: -25.5, z2: -4.5 },
    doorSide: 'E',
    description: 'Topographical maps, terrestrial globes, 3D terrain relief models, and meteorological instruments.'
  });
  addClassroom(1, '116', 'Class VIII - C', 'West Wing', { x1: -32.0, z1: -4.5, x2: -25.5, z2: 4.0 }, 'E', 'middle');
  addClassroom(1, '117', 'Class VIII - D', 'West Wing', { x1: -32.0, z1: 4.0, x2: -25.5, z2: 12.5 }, 'E', 'middle');

  // East Front (Z: -15..+11.5 -> 4 classrooms: C40..C43)
  addClassroom(1, '118', 'Class VIII - E', 'East Wing', { x1: 17.0, z1: -15.0, x2: 23.5, z2: -8.5 }, 'W', 'middle');
  addClassroom(1, '119', 'Class IX - A', 'East Wing', { x1: 17.0, z1: -8.5, x2: 23.5, z2: -2.0 }, 'W', 'senior');
  addClassroom(1, '120', 'Class IX - B', 'East Wing', { x1: 17.0, z1: -2.0, x2: 23.5, z2: 4.75 }, 'W', 'senior');
  addClassroom(1, '121', 'Class IX - C', 'East Wing', { x1: 17.0, z1: 4.75, x2: 23.5, z2: 11.5 }, 'W', 'senior');

  // East Back (Z: -23.5..+17.5 -> 3 classrooms? Wait: count carefully so total = 65!)
  // So far: 22 (G) + 21 (F1 so far) = 43! Let's put 2 more on F1? No, let's check F2 & F3!
  // Let's keep F1 at 21 classrooms (C23..C43) and use East Back F1 for Exam Cell, Activity Hall & Washrooms!
  // Wait: let's check F2 and F3:
  // If F0 = 22, F1 = 21 (total 43), F2 = 12 (total 55), F3 = 10 (total 65)!! Let's verify F2 & F3!
  addRoom({
    id: 'CONF-ROOM',
    code: '1-CONF',
    name: 'Conference Room (50-Seat Boardroom)',
    category: 'conference',
    floor: 1,
    wing: 'South Wing',
    bounds: { x1: -17.0, z1: 15.0, x2: 2.0, z2: 21.5 },
    doorSide: 'S',
    description: '50-seat executive boardroom with long conference table, leather chairs, and large presentation screen.'
  });
  addRoom({
    id: 'WC-G1',
    code: '1-WC-G',
    name: "Girls' Washroom (1st Floor — 9 Toilets)",
    category: 'washroom',
    gender: 'girls',
    toilets: 9,
    floor: 1,
    wing: 'South-East Wing',
    bounds: { x1: 20.0, z1: 17.5, x2: 26.0, z2: 29.0 },
    doorSide: 'N',
    description: "1st Floor Girls' Washroom with 9 stalls and washbasins."
  });
  addRoom({
    id: 'WC-B1',
    code: '1-WC-B',
    name: "Boys' Washroom (1st Floor — 5 Toilets)",
    category: 'washroom',
    gender: 'boys',
    toilets: 5,
    floor: 1,
    wing: 'South-East Wing',
    bounds: { x1: 26.0, z1: 17.5, x2: 32.0, z2: 29.0 },
    doorSide: 'N',
    description: "1st Floor Boys' Washroom with 5 stalls and washbasins."
  });

  // =========================================================
  // FLOOR 2 (2ND FLOOR) — 12 Classrooms + 7 Labs + Senior Library + Washrooms
  // =========================================================
  // North Front (5 rooms)
  addClassroom(2, '201', 'Class IX - D', 'North Wing', { x1: -17.0, z1: -21.5, x2: -10.2, z2: -15.0 }, 'S', 'senior');
  addClassroom(2, '202', 'Class IX - E', 'North Wing', { x1: -10.2, z1: -21.5, x2: -3.4, z2: -15.0 }, 'S', 'senior');
  addClassroom(2, '203', 'Class X - A', 'North Wing', { x1: -3.4, z1: -21.5, x2: 3.4, z2: -15.0 }, 'S', 'senior');
  addClassroom(2, '204', 'Class X - B', 'North Wing', { x1: 3.4, z1: -21.5, x2: 10.2, z2: -15.0 }, 'S', 'senior');
  addClassroom(2, '205', 'Class X - C', 'North Wing', { x1: 10.2, z1: -21.5, x2: 17.0, z2: -15.0 }, 'S', 'senior');

  // North Back (Comp Lab 3, Comp Lab 4, + 5 classrooms? Wait: 12 total on F2 -> 5 front + 4 back = 9, + 3 on West/East = 12!)
  addRoom({
    id: 'LAB-COMP3',
    code: '2-CL3',
    name: 'Computer Lab 3 (44 PCs)',
    category: 'lab',
    labType: 'computer',
    floor: 2,
    wing: 'North Wing',
    bounds: { x1: -32.0, z1: -29.0, x2: -21.0, z2: -23.5 },
    doorSide: 'S',
    description: '44 desktop PCs for Senior Secondary Computer Science & Informatics Practices.'
  });
  addRoom({
    id: 'LAB-COMP4',
    code: '2-CL4',
    name: 'Computer Lab 4 (44 PCs)',
    category: 'lab',
    labType: 'computer',
    floor: 2,
    wing: 'North Wing',
    bounds: { x1: -21.0, z1: -29.0, x2: -10.0, z2: -23.5 },
    doorSide: 'S',
    description: '44 desktop PCs with Python, SQL, and Web Dev workstations.'
  });
  addClassroom(2, '206', 'Class X - D', 'North Wing', { x1: -10.0, z1: -29.0, x2: 0.5, z2: -23.5 }, 'S', 'senior');
  addClassroom(2, '207', 'Class X - E', 'North Wing', { x1: 0.5, z1: -29.0, x2: 11.0, z2: -23.5 }, 'S', 'senior');
  addClassroom(2, '208', 'Class XI - A (Science)', 'North Wing', { x1: 11.0, z1: -29.0, x2: 21.5, z2: -23.5 }, 'S', 'senior');
  addClassroom(2, '209', 'Class XI - B (Science)', 'North Wing', { x1: 21.5, z1: -29.0, x2: 32.0, z2: -23.5 }, 'S', 'senior');

  // West Back (Physics Lab & Chemistry Lab)
  addRoom({
    id: 'LAB-PHYSICS',
    code: '2-PHY',
    name: 'Physics Lab (~40 Students)',
    category: 'lab',
    labType: 'physics',
    floor: 2,
    wing: 'West Wing',
    bounds: { x1: -32.0, z1: -23.5, x2: -25.5, z2: -7.0 },
    doorSide: 'E',
    description: 'Experiment benches with optical benches, galvanometers, pendulums, circuits, and apparatus for 40 students.'
  });
  addRoom({
    id: 'LAB-CHEM',
    code: '2-CHM',
    name: 'Chemistry Lab (~40 Students)',
    category: 'lab',
    labType: 'chemistry',
    floor: 2,
    wing: 'West Wing',
    bounds: { x1: -32.0, z1: -7.0, x2: -25.5, z2: 10.0 },
    doorSide: 'E',
    description: 'Chemical shelves, titration benches, double distillation plant, centrifuge, analytical balances, and MSDS safety binders.'
  });

  // East Back (Biology Lab & Bio-Tech Lab)
  addRoom({
    id: 'LAB-BIO',
    code: '2-BIO',
    name: 'Biology Lab',
    category: 'lab',
    labType: 'biology',
    floor: 2,
    wing: 'East Wing',
    bounds: { x1: 25.5, z1: -23.5, x2: 32.0, z2: -7.0 },
    doorSide: 'W',
    description: 'Compound microscopes, preserved specimen jars, skeleton model, and slide preparation stations.'
  });
  addRoom({
    id: 'LAB-BIOTECH',
    code: '2-BT',
    name: 'Bio-Tech Lab',
    category: 'lab',
    labType: 'biotech',
    floor: 2,
    wing: 'East Wing',
    bounds: { x1: 25.5, z1: -7.0, x2: 32.0, z2: 10.0 },
    doorSide: 'W',
    description: 'Advanced microscopes, PCR/culture workstations, incubators, specimen jars, and sterile laminar bench.'
  });

  // West & East Front F2 (3 classrooms -> brings F2 to 12)
  addClassroom(2, '210', 'Class XI - C (Commerce)', 'West Wing', { x1: -23.5, z1: -15.0, x2: -17.0, z2: -5.0 }, 'E', 'senior');
  addClassroom(2, '211', 'Class XI - D (Commerce)', 'West Wing', { x1: -23.5, z1: -5.0, x2: -17.0, z2: 5.0 }, 'E', 'senior');
  addClassroom(2, '212', 'Class XI - E (Humanities)', 'East Wing', { x1: 17.0, z1: -15.0, x2: 23.5, z2: -5.0 }, 'W', 'senior');

  // South Wing F2: Senior Library + Future Skill Lab
  addRoom({
    id: 'LIB-SR',
    code: '2-LIB',
    name: 'Senior Library (VI–XII • 20,000+ Books)',
    category: 'library',
    floor: 2,
    wing: 'South Wing',
    bounds: { x1: -23.5, z1: 15.0, x2: 0.0, z2: 21.5 },
    doorSide: 'N',
    description: 'Expansive Senior Library with 20,000+ books aesthetic, reading tables, reference section, and computerized issue/return counter.'
  });
  addRoom({
    id: 'LAB-FUTURE',
    code: '2-FSL',
    name: 'Future Skill Lab (AI, Robotics & Coding)',
    category: 'lab',
    labType: 'future',
    floor: 2,
    wing: 'South Wing',
    bounds: { x1: 0.0, z1: 15.0, x2: 14.0, z2: 21.5 },
    doorSide: 'N',
    description: 'AI, Robotics, Coding & Design Thinking workstations with 3D printers, robotic arms, and electronics kits.'
  });
  addRoom({
    id: 'WC-G2',
    code: '2-WC-G',
    name: "Girls' Washroom (2nd Floor — 9 Toilets)",
    category: 'washroom',
    gender: 'girls',
    toilets: 9,
    floor: 2,
    wing: 'South-East Wing',
    bounds: { x1: 20.0, z1: 17.5, x2: 26.0, z2: 29.0 },
    doorSide: 'N',
    description: "2nd Floor Girls' Washroom with 9 stalls and washbasins."
  });
  addRoom({
    id: 'WC-B2',
    code: '2-WC-B',
    name: "Boys' Washroom (2nd Floor — 5 Toilets)",
    category: 'washroom',
    gender: 'boys',
    toilets: 5,
    floor: 2,
    wing: 'South-East Wing',
    bounds: { x1: 26.0, z1: 17.5, x2: 32.0, z2: 29.0 },
    doorSide: 'N',
    description: "2nd Floor Boys' Washroom with 5 stalls and washbasins."
  });

  // =========================================================
  // FLOOR 3 (TOP FLOOR) — 10 Classrooms (Total = 65!) + TOP-FLOOR AUDITORIUM + Washrooms
  // =========================================================
  // North Front (5 classrooms: C56..C60)
  addClassroom(3, '301', 'Class XII - A (Science)', 'North Wing', { x1: -17.0, z1: -21.5, x2: -10.2, z2: -15.0 }, 'S', 'senior');
  addClassroom(3, '302', 'Class XII - B (Science)', 'North Wing', { x1: -10.2, z1: -21.5, x2: -3.4, z2: -15.0 }, 'S', 'senior');
  addClassroom(3, '303', 'Class XII - C (Commerce)', 'North Wing', { x1: -3.4, z1: -21.5, x2: 3.4, z2: -15.0 }, 'S', 'senior');
  addClassroom(3, '304', 'Class XII - D (Commerce)', 'North Wing', { x1: 3.4, z1: -21.5, x2: 10.2, z2: -15.0 }, 'S', 'senior');
  addClassroom(3, '305', 'Class XII - E (Humanities)', 'North Wing', { x1: 10.2, z1: -21.5, x2: 17.0, z2: -15.0 }, 'S', 'senior');

  // North Back (5 classrooms: C61..C65 -> EXACTLY 65 CLASSROOMS!)
  addClassroom(3, '306', 'Class XII - F (Science)', 'North Wing', { x1: -32.0, z1: -29.0, x2: -19.2, z2: -23.5 }, 'S', 'senior');
  addClassroom(3, '307', 'Class XI - F (Science)', 'North Wing', { x1: -19.2, z1: -29.0, x2: -6.4, z2: -23.5 }, 'S', 'senior');
  addClassroom(3, '308', 'Class X - F', 'North Wing', { x1: -6.4, z1: -29.0, x2: 6.4, z2: -23.5 }, 'S', 'senior');
  addClassroom(3, '309', 'Class IX - F', 'North Wing', { x1: 6.4, z1: -29.0, x2: 19.2, z2: -23.5 }, 'S', 'senior');
  addClassroom(3, '310', 'Class VIII - F', 'North Wing', { x1: 19.2, z1: -29.0, x2: 32.0, z2: -23.5 }, 'S', 'senior');

  // TOP-FLOOR AUDITORIUM (South Feature Wing Floor 3, above Ground Stage!)
  addRoom({
    id: 'AUDITORIUM',
    code: '3-AUD',
    name: 'Top-Floor Auditorium (350 Seats)',
    category: 'auditorium',
    floor: 3,
    wing: 'South Red-and-White Wing',
    bounds: { x1: -17.0, z1: 12.0, x2: 14.0, z2: 29.0 },
    doorSide: 'E',
    description: '350-seat Auditorium with curved wooden stage, overhead lighting truss, projector & pull-down screen, marble pillars, curtained windows, wooden sound booth, and exit to Red Corner Staircase Tower.'
  });

  // Floor 3 Washrooms (9 Girls + 6 Boys = 57 total toilets!)
  addRoom({
    id: 'WC-G3',
    code: '3-WC-G',
    name: "Girls' Washroom (3rd Floor — 9 Toilets)",
    category: 'washroom',
    gender: 'girls',
    toilets: 9,
    floor: 3,
    wing: 'South-East Wing',
    bounds: { x1: 20.0, z1: 17.5, x2: 26.0, z2: 29.0 },
    doorSide: 'N',
    description: "3rd Floor Girls' Washroom with 9 stalls and washbasins."
  });
  addRoom({
    id: 'WC-B3',
    code: '3-WC-B',
    name: "Boys' Washroom (3rd Floor — 6 Toilets)",
    category: 'washroom',
    gender: 'boys',
    toilets: 6,
    floor: 3,
    wing: 'South-East Wing',
    bounds: { x1: 26.0, z1: 17.5, x2: 32.0, z2: 29.0 },
    doorSide: 'N',
    description: "3rd Floor Boys' Washroom with 6 stalls and washbasins."
  });

  return rooms;
}

export const CAMPUS_ROOMS = buildCampusRooms();

export function getDoorPosition(room) {
  const { x1, z1, x2, z2 } = room.bounds;
  const cx = (x1 + x2) * 0.5;
  const cz = (z1 + z2) * 0.5;
  switch (room.doorSide) {
    case 'N': return { x: cx, z: z1, axis: 'x' };
    case 'S': return { x: cx, z: z2, axis: 'x' };
    case 'W': return { x: x1, z: cz, axis: 'z' };
    case 'E': return { x: x2, z: cz, axis: 'z' };
    default: return { x: cx, z: z2, axis: 'x' };
  }
}

export function getRoomSpawnPoint(room) {
  const door = getDoorPosition(room);
  const y = FLOOR_Y[room.floor];
  const offset = 1.6;
  let x = door.x;
  let z = door.z;
  let yaw = 0;
  if (room.doorSide === 'N') { z -= offset; yaw = 0; }
  if (room.doorSide === 'S') { z += offset; yaw = Math.PI; }
  if (room.doorSide === 'W') { x -= offset; yaw = Math.PI * 0.5; }
  if (room.doorSide === 'E') { x += offset; yaw = -Math.PI * 0.5; }
  return { x, y, z, yaw };
}
