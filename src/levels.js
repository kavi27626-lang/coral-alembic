(function (global) {
  "use strict";

  const CA = (global.CoralAlembic = global.CoralAlembic || {});

  function t(x, y, kind, opts = {}) {
    return {
      x,
      y,
      kind,
      rot: opts.rot || 0,
      solutionRot: opts.solutionRot !== undefined ? opts.solutionRot : (opts.rot || 0),
      rotatable: opts.rotatable !== undefined ? opts.rotatable : false,
      ports: opts.ports || null,
      charge: opts.charge || "none",
      temp: opts.temp !== undefined ? opts.temp : 30,
      vapor: !!opts.vapor,
      // Valve
      valveFlow: opts.valveFlow !== undefined ? opts.valveFlow : 1.0,
      solutionValve: opts.solutionValve !== undefined ? opts.solutionValve : 1.0,
      // Rail
      railState: opts.railState || 0,
      railIn: opts.railIn !== undefined ? opts.railIn : 3,
      railOutA: opts.railOutA !== undefined ? opts.railOutA : 1,
      railOutB: opts.railOutB !== undefined ? opts.railOutB : 2,
      solutionRail: opts.solutionRail !== undefined ? opts.solutionRail : 0,
      // Tide Gate
      calcifyStart: opts.calcifyStart !== undefined ? opts.calcifyStart : 0,
      calcifyDuration: opts.calcifyDuration !== undefined ? opts.calcifyDuration : 80,
      // Flask
      flaskName: opts.flaskName || "Elixir",
      reqCharge: opts.reqCharge || "none",
      reqCondense: opts.reqCondense !== undefined ? opts.reqCondense : true,
      elixirColor: opts.elixirColor || "#3df5e6",
      // Hint text
      hintText: opts.hintText || "",
    };
  }

  CA.LEVELS = [
    // =========================================================================
    // LEVEL 1 – THE GLOWING LAGOON
    // =========================================================================
    {
      id: 1,
      name: "The Glowing Lagoon",
      subtitle: "Atoll Training Network",
      theme: "lagoon",
      cols: 7,
      rows: 5,
      tideLimit: 120,
      difficulty: "Very Easy",
      description: "Rotate the coral conduits to guide vapor through the Cooling Ring into the Lagoon Flask.",
      elixir: {
        name: "Lagoon Dew",
        color: "#3df5e6",
        desc: "A shimmering turquoise distillate prized by reef apprentices for calming tidal currents.",
      },
      reward: "+1 Sun Pearl",
      tutorials: [
        "Welcome, Alchemist! Click any glowing pipe tile to rotate it until water flows from the left Geyser into the right Alembic Flask.",
        "Notice the icy blue Condenser Ring in the center. Warm vapor must pass through a Condenser so liquid droplets form inside the pipes.",
        "Fill the Lagoon Dew Flask to 100% before the Tide Countdown reaches zero!",
      ],
      tiles: [
        t(0, 2, "source", { ports: [1], vapor: true, temp: 48, charge: "none" }),
        t(1, 2, "straight", { rot: 0, solutionRot: 1, rotatable: true, hintText: "Rotate the straight pipe near the source to connect East–West." }),
        t(2, 2, "elbow", { rot: 0, solutionRot: 2, rotatable: true, hintText: "Turn this elbow to send the stream South toward the Condenser." }),
        t(2, 3, "elbow", { rot: 2, solutionRot: 0, rotatable: true, hintText: "Rotate this lower elbow so flow enters the Condenser Ring." }),
        t(3, 3, "condenser", { rot: 1, ports: [1, 3] }),
        t(4, 3, "elbow", { rot: 1, solutionRot: 3, rotatable: true, hintText: "Guide the condensed droplets North from the Condenser." }),
        t(4, 2, "elbow", { rot: 3, solutionRot: 1, rotatable: true, hintText: "Turn this elbow East toward the Lagoon Dew Flask." }),
        t(5, 2, "straight", { rot: 0, solutionRot: 1, rotatable: true, hintText: "Align the final conduit straight into the flask." }),
        t(6, 2, "flask", { ports: [3], flaskName: "Lagoon Dew", reqCharge: "none", reqCondense: true, elixirColor: "#3df5e6" }),
        // Reef rocks & coral ambiance
        t(1, 0, "rock"),
        t(4, 0, "rock"),
        t(1, 4, "rock"),
        t(5, 4, "rock"),
      ],
    },

    // =========================================================================
    // LEVEL 2 – THE CRYSTAL REEF
    // =========================================================================
    {
      id: 2,
      name: "The Crystal Reef",
      subtitle: "Charged Node Separation",
      theme: "crystal",
      cols: 8,
      rows: 5,
      tideLimit: 135,
      difficulty: "Easy",
      description: "Identical Azure charges must never share a connected path! Isolate them using the Overpass Bridge.",
      elixir: {
        name: "Prismatic Reef Tonic",
        color: "#6be6ff",
        desc: "Harmonized azure and amethyst essences stabilized inside crystalline resonance.",
      },
      reward: "+2 Crystal Pearls",
      tutorials: [
        "Two Azure Charged Nodes are currently linked through the T-junction, causing a Charge Clash! Identical charges must never touch the same path.",
        "Rotate the upper T-junction to sever the bridge between the two Azure paths, then route them cleanly across the Overpass Bridge.",
      ],
      tiles: [
        // Upper Azure-1 -> Flask 1 at (7,3) via Overpass N-S
        t(0, 1, "source", { ports: [1], vapor: true, temp: 50 }),
        t(1, 1, "straight", { rot: 0, solutionRot: 1, rotatable: true, hintText: "Align the upper inlet pipe East–West." }),
        t(2, 1, "node", { charge: "azure", ports: [1, 3] }),
        t(3, 1, "tee", { rot: 2, solutionRot: 0, rotatable: true, hintText: "Rotate this T-junction so its open bottom port no longer links the two Azure nodes!" }),
        t(4, 1, "elbow", { rot: 0, solutionRot: 2, rotatable: true, hintText: "Send Azure-1 South into the vertical Overpass channel." }),
        t(4, 2, "overpass", { rot: 0 }),
        t(4, 3, "elbow", { rot: 3, solutionRot: 0, rotatable: true, hintText: "Turn Azure-1 East into the lower Condenser." }),
        t(5, 3, "condenser", { rot: 1, ports: [1, 3] }),
        t(6, 3, "straight", { rot: 0, solutionRot: 1, rotatable: true, hintText: "Connect Azure-1 into the Azure Dew Flask." }),
        t(7, 3, "flask", { ports: [3], flaskName: "Azure Dew", reqCharge: "azure", reqCondense: true, elixirColor: "#38d9ff" }),

        // Middle-Lower Azure-2 -> Flask 2 at (7,1) via Overpass E-W
        t(0, 3, "source", { ports: [1], vapor: true, temp: 50 }),
        t(1, 3, "straight", { rot: 1, solutionRot: 1, rotatable: true }),
        t(2, 3, "node", { charge: "azure", ports: [1, 3] }),
        t(3, 3, "tee", { rot: 0, solutionRot: 3, rotatable: true, hintText: "Rotate this lower junction so Azure-2 connects only West and North." }),
        t(3, 2, "tee", { rot: 3, solutionRot: 1, rotatable: true, hintText: "Rotate this junction to feed Azure-2 East through the Overpass." }),
        t(5, 2, "elbow", { rot: 0, solutionRot: 3, rotatable: true, hintText: "Turn Azure-2 North after exiting the Overpass." }),
        t(5, 1, "elbow", { rot: 3, solutionRot: 1, rotatable: true, hintText: "Direct Azure-2 East into the upper Condenser." }),
        t(6, 1, "condenser", { rot: 1, ports: [1, 3] }),
        t(7, 1, "flask", { ports: [3], flaskName: "Azure Pearl", reqCharge: "azure", reqCondense: true, elixirColor: "#5ffbf1" }),

        // Lower Amethyst -> Flask 3 at (7,4)
        t(0, 4, "source", { ports: [1], vapor: true, temp: 48 }),
        t(1, 4, "straight", { rot: 0, solutionRot: 1, rotatable: true, hintText: "Connect the Amethyst stream East–West." }),
        t(2, 4, "node", { charge: "amethyst", ports: [1, 3] }),
        t(3, 4, "straight", { rot: 1, solutionRot: 1, rotatable: true }),
        t(4, 4, "straight", { rot: 0, solutionRot: 1, rotatable: true, hintText: "Align the Amethyst conduit into its Condenser." }),
        t(5, 4, "condenser", { rot: 1, ports: [1, 3] }),
        t(6, 4, "straight", { rot: 0, solutionRot: 1, rotatable: true, hintText: "Finish connecting the Amethyst Essence Flask." }),
        t(7, 4, "flask", { ports: [3], flaskName: "Amethyst Serum", reqCharge: "amethyst", reqCondense: true, elixirColor: "#cb7dff" }),

        // Crystal obstacles
        t(1, 0, "rock"),
        t(6, 0, "rock"),
        t(1, 2, "rock"),
        t(6, 2, "rock"),
      ],
    },

    // =========================================================================
    // LEVEL 3 – THE CONDENSATION CHAMBER
    // =========================================================================
    {
      id: 3,
      name: "The Condensation Chamber",
      subtitle: "Thermal & Rail Regulation",
      theme: "chamber",
      cols: 8,
      rows: 6,
      tideLimit: 150,
      difficulty: "Medium",
      description: "Throttle the thermal valve so vapor can condense without overheating, and shift the brass Rail to fill both flasks!",
      elixir: {
        name: "Sunken Mist & Amber Nectar",
        color: "#b788ff",
        desc: "Dual-chamber condensates forged from tamed volcanic vents and rhythmic tidal rails.",
      },
      reward: "+3 Chamber Pearls",
      tutorials: [
        "The Thermal Vent emits scalding 92°C vapor! Click the golden Flow Valve to throttle it to 50% so the Condenser can cool it into droplets.",
        "Click the Brass Rail at the fork to toggle the bridge between the upper and lower flasks—if one flask starts getting hot, switch the rail so it cools down!",
      ],
      tiles: [
        t(0, 2, "source", { ports: [1], vapor: true, temp: 92 }),
        t(1, 2, "valve", { ports: [1, 3], valveFlow: 1.0, solutionValve: 0.5, hintText: "Click the Flow Valve to throttle flow to 50% and prevent overheating!" }),
        t(2, 2, "straight", { rot: 0, solutionRot: 1, rotatable: true, hintText: "Rotate the conduit into the Condenser." }),
        t(3, 2, "condenser", { rot: 1, ports: [1, 3] }),
        t(4, 2, "rail", { railState: 0, railIn: 3, railOutA: 0, railOutB: 2, solutionRail: 0, hintText: "Click the Brass Rail to alternate flow between Chamber Mist (Up) and Amethyst Nectar (Down)." }),

        // Upper branch -> Flask 1
        t(4, 1, "elbow", { rot: 3, solutionRot: 1, rotatable: true, hintText: "Turn the upper rail branch East toward Chamber Mist." }),
        t(5, 1, "straight", { rot: 0, solutionRot: 1, rotatable: true, hintText: "Connect the upper pipe East–West." }),
        t(6, 1, "straight", { rot: 1, solutionRot: 1, rotatable: true }),
        t(7, 1, "flask", { ports: [3], flaskName: "Chamber Mist", reqCharge: "none", reqCondense: true, elixirColor: "#4ceeff" }),

        // Lower branch -> Flask 2
        t(4, 3, "straight", { rot: 1, solutionRot: 0, rotatable: true, hintText: "Align the lower rail branch vertically South." }),
        t(4, 4, "elbow", { rot: 2, solutionRot: 0, rotatable: true, hintText: "Turn the lower branch East toward the Amethyst Node." }),
        t(5, 4, "node", { charge: "amethyst", ports: [1, 3] }),
        t(6, 4, "straight", { rot: 0, solutionRot: 1, rotatable: true, hintText: "Connect the Amethyst branch into the lower flask." }),
        t(7, 4, "flask", { ports: [3], flaskName: "Amethyst Nectar", reqCharge: "amethyst", reqCondense: true, elixirColor: "#cb7dff" }),

        // Chamber Pillars
        t(1, 0, "rock"),
        t(6, 0, "rock"),
        t(2, 4, "rock"),
        t(1, 5, "rock"),
        t(6, 5, "rock"),
      ],
    },

    // =========================================================================
    // LEVEL 4 – THE CALCIFYING ABYSS
    // =========================================================================
    {
      id: 4,
      name: "The Calcifying Abyss",
      subtitle: "Encroaching Tide Barriers",
      theme: "abyss",
      cols: 9,
      rows: 6,
      tideLimit: 140,
      difficulty: "Hard",
      description: "Seal the network before the Tide Gates calcify! Separate identical Azure & Amber nodes, cool the vents, and vent excess heat via the Rail.",
      elixir: {
        name: "Abyssal Lantern Draft",
        color: "#ffc95c",
        desc: "Distilled at crushing depth before limestone tides could entomb the ancient conduits.",
      },
      reward: "+4 Abyssal Pearls",
      tutorials: [
        "Tide Gates gradually calcify over time and seal shut at 100%. Active flowing water slows calcification, so connect gated paths quickly!",
        "Use the Rail on the Amber stream to vent heat into the Cooling Basin whenever the Amber Core flask gets too hot.",
      ],
      tiles: [
        // Row 0: Source 1 -> Valve -> Azure-1 -> Condenser -> Tide Gate 1 -> Flask 1
        t(0, 0, "source", { ports: [1], vapor: true, temp: 88 }),
        t(1, 0, "valve", { ports: [1, 3], valveFlow: 1.0, solutionValve: 0.5, hintText: "Throttle the upper Flow Valve to 50%." }),
        t(2, 0, "node", { charge: "azure", ports: [1, 3] }),
        t(3, 0, "tee", { rot: 2, solutionRot: 0, rotatable: true, hintText: "Rotate this T-junction so Azure-1 disconnects from the lower Azure-2 branch!" }),
        t(4, 0, "condenser", { rot: 1, ports: [1, 3] }),
        t(5, 0, "tide_gate", { ports: [1, 3], calcifyStart: 10, calcifyDuration: 75 }),
        t(6, 0, "straight", { rot: 0, solutionRot: 1, rotatable: true, hintText: "Align the pipe past Tide Gate 1." }),
        t(7, 0, "straight", { rot: 1, solutionRot: 1, rotatable: true }),
        t(8, 0, "flask", { ports: [3], flaskName: "Abyssal Azure", reqCharge: "azure", reqCondense: true, elixirColor: "#38d9ff" }),

        // Bridge link causing initial Azure clash until (3,0) rotated
        t(3, 1, "straight", { rot: 0, solutionRot: 0, rotatable: true }),

        // Row 3->2->4: Source 2 -> Azure-2 -> Overpass E-W -> Condenser -> Tide Gate 2 -> Flask 2
        t(0, 3, "source", { ports: [1], vapor: true, temp: 52 }),
        t(1, 3, "node", { charge: "azure", ports: [1, 3] }),
        t(2, 3, "straight", { rot: 0, solutionRot: 1, rotatable: true, hintText: "Connect Azure-2 East." }),
        t(3, 3, "elbow", { rot: 0, solutionRot: 3, rotatable: true, hintText: "Turn Azure-2 North toward the Overpass." }),
        t(3, 2, "tee", { rot: 3, solutionRot: 1, rotatable: true, hintText: "Direct Azure-2 East into the Overpass Bridge." }),
        t(4, 2, "overpass", { rot: 0 }),
        t(5, 2, "elbow", { rot: 0, solutionRot: 2, rotatable: true, hintText: "Turn Azure-2 South after the Overpass." }),
        t(5, 3, "condenser", { rot: 0, ports: [0, 2] }),
        t(5, 4, "elbow", { rot: 2, solutionRot: 0, rotatable: true, hintText: "Turn Azure-2 East toward Tide Gate 2." }),
        t(6, 4, "tide_gate", { ports: [1, 3], calcifyStart: 15, calcifyDuration: 85 }),
        t(7, 4, "straight", { rot: 0, solutionRot: 1, rotatable: true, hintText: "Complete the path to Trench Pearl." }),
        t(8, 4, "flask", { ports: [3], flaskName: "Trench Pearl", reqCharge: "azure", reqCondense: true, elixirColor: "#5ffbf1" }),

        // Amber Stream: Source 3 (0,5) -> Valve -> Amber-1 -> Overpass N-S -> Row 1 -> Rail -> Flask 3 / Vent
        t(0, 5, "source", { ports: [1], vapor: true, temp: 86 }),
        t(1, 5, "valve", { ports: [1, 3], valveFlow: 1.0, solutionValve: 0.5, hintText: "Throttle the lower Amber Flow Valve to 50%." }),
        t(2, 5, "node", { charge: "amber", ports: [1, 3] }),
        t(3, 5, "straight", { rot: 0, solutionRot: 1, rotatable: true, hintText: "Route Amber-1 East toward the vertical shaft." }),
        t(4, 5, "elbow", { rot: 0, solutionRot: 3, rotatable: true, hintText: "Turn Amber-1 North into the vertical shaft." }),
        t(4, 4, "straight", { rot: 1, solutionRot: 0, rotatable: true, hintText: "Align the vertical Amber conduit North–South." }),
        t(4, 3, "straight", { rot: 0, solutionRot: 0, rotatable: true }),
        // Overpass (4,2) carries N-S straight up to (4,1)
        t(4, 1, "elbow", { rot: 3, solutionRot: 1, rotatable: true, hintText: "Turn Amber-1 East above the Overpass." }),
        t(5, 1, "condenser", { rot: 1, ports: [1, 3] }),
        t(6, 1, "rail", { railState: 0, railIn: 3, railOutA: 1, railOutB: 2, solutionRail: 0, hintText: "Keep Rail East to fill Amber Core, or toggle South to cool down at the Vent." }),
        t(7, 1, "tee", { rot: 2, solutionRot: 0, rotatable: true, hintText: "Rotate this T-junction so it does NOT touch the stray Amber-2 crystal below!" }),
        t(8, 1, "flask", { ports: [3], flaskName: "Amber Core", reqCharge: "amber", reqCondense: true, elixirColor: "#ffc95c" }),
        t(6, 2, "vent", { ports: [0] }),
        t(7, 2, "node", { charge: "amber", ports: [0] }),

        // Abyssal rocks
        t(2, 1, "rock"),
        t(2, 4, "rock"),
        t(7, 5, "rock"),
      ],
    },

    // =========================================================================
    // LEVEL 5 – THE ANCIENT CORAL CORE
    // =========================================================================
    {
      id: 5,
      name: "The Ancient Coral Core",
      subtitle: "Grand Master Alembic",
      theme: "core",
      cols: 10,
      rows: 6,
      tideLimit: 165,
      difficulty: "Master",
      description: "Combine every alchemy discipline across four flasks and two moving rails to distill the legendary Pure Coral Elixir!",
      elixir: {
        name: "Pure Coral Elixir",
        color: "#ffd479",
        desc: "The radiant heart of the sunken laboratory—living bioluminescence crystallized in eternal equilibrium.",
      },
      reward: "Grand Alchemist Crown",
      tutorials: [
        "Final Sanctuary! Separate both Azure nodes AND isolate the stray Amethyst crystal on the lower branch.",
        "Balance Valves, guide streams across the Overpass, use both Brass Rails to manage heat, and fill all four flasks before the Tide Gates seal!",
      ],
      tiles: [
        // Stream 1: Azure-1 -> Flask 1 (9,0)
        t(0, 0, "source", { ports: [1], vapor: true, temp: 90 }),
        t(1, 0, "valve", { ports: [1, 3], valveFlow: 1.0, solutionValve: 0.5, hintText: "Set the upper Azure Valve to 50%." }),
        t(2, 0, "node", { charge: "azure", ports: [1, 3] }),
        t(3, 0, "tee", { rot: 2, solutionRot: 0, rotatable: true, hintText: "Disconnect the top T-junction from the vertical Azure bridge below." }),
        t(4, 0, "condenser", { rot: 1, ports: [1, 3] }),
        t(5, 0, "tide_gate", { ports: [1, 3], calcifyStart: 12, calcifyDuration: 95 }),
        t(6, 0, "straight", { rot: 0, solutionRot: 1, rotatable: true, hintText: "Connect Azure-1 past the Tide Gate." }),
        t(7, 0, "straight", { rot: 1, solutionRot: 1, rotatable: true }),
        t(8, 0, "straight", { rot: 0, solutionRot: 1, rotatable: true, hintText: "Finish routing into Azure Pearl." }),
        t(9, 0, "flask", { ports: [3], flaskName: "Azure Pearl", reqCharge: "azure", reqCondense: true, elixirColor: "#38d9ff" }),

        // Clash link (3,1)
        t(3, 1, "straight", { rot: 0, solutionRot: 0, rotatable: true }),

        // Stream 2: Azure-2 -> Overpass E-W -> Condenser -> Rail 1 -> Flask 2 (9,3) / Vent (6,3)
        t(0, 3, "source", { ports: [1], vapor: true, temp: 82 }),
        t(1, 3, "node", { charge: "azure", ports: [1, 3] }),
        t(2, 3, "straight", { rot: 0, solutionRot: 1, rotatable: true, hintText: "Align Azure-2 East." }),
        t(3, 3, "elbow", { rot: 0, solutionRot: 3, rotatable: true, hintText: "Turn Azure-2 North." }),
        t(3, 2, "tee", { rot: 3, solutionRot: 1, rotatable: true, hintText: "Route Azure-2 East through the Overpass Bridge." }),
        t(4, 2, "overpass", { rot: 0 }),
        t(5, 2, "condenser", { rot: 1, ports: [1, 3] }),
        t(6, 2, "rail", { railState: 0, railIn: 3, railOutA: 1, railOutB: 2, solutionRail: 0, hintText: "Rail 1 feeds Azure Tide (East) or vents excess heat South." }),
        t(7, 2, "straight", { rot: 0, solutionRot: 1, rotatable: true, hintText: "Continue the East Rail path." }),
        t(8, 2, "elbow", { rot: 0, solutionRot: 2, rotatable: true, hintText: "Turn Azure-2 South toward Azure Tide." }),
        t(8, 3, "elbow", { rot: 2, solutionRot: 0, rotatable: true, hintText: "Turn Azure-2 East into Azure Tide." }),
        t(9, 3, "flask", { ports: [3], flaskName: "Azure Tide", reqCharge: "azure", reqCondense: true, elixirColor: "#5ffbf1" }),
        t(6, 3, "vent", { ports: [0] }),

        // Stream 3: Amethyst-1 -> Overpass N-S -> Row 1 -> Flask 3 (9,1)
        t(0, 4, "source", { ports: [1], vapor: true, temp: 84 }),
        t(1, 4, "valve", { ports: [1, 3], valveFlow: 1.0, solutionValve: 0.5, hintText: "Throttle the Amethyst Valve to 50%." }),
        t(2, 4, "node", { charge: "amethyst", ports: [1, 3] }),
        t(3, 4, "straight", { rot: 0, solutionRot: 1, rotatable: true, hintText: "Connect Amethyst-1 East." }),
        t(4, 4, "tee", { rot: 0, solutionRot: 3, rotatable: true, hintText: "Rotate this T-junction so it disconnects the stray Amethyst-2 crystal on the right!" }),
        t(5, 4, "node", { charge: "amethyst", ports: [3] }),
        t(4, 3, "straight", { rot: 1, solutionRot: 0, rotatable: true, hintText: "Align the vertical Amethyst shaft through the Overpass." }),
        t(4, 1, "elbow", { rot: 3, solutionRot: 1, rotatable: true, hintText: "Turn Amethyst-1 East above the Overpass." }),
        t(5, 1, "condenser", { rot: 1, ports: [1, 3] }),
        t(6, 1, "straight", { rot: 0, solutionRot: 1, rotatable: true, hintText: "Align the Amethyst conduit East–West." }),
        t(7, 1, "straight", { rot: 1, solutionRot: 1, rotatable: true }),
        t(8, 1, "straight", { rot: 0, solutionRot: 1, rotatable: true, hintText: "Connect the final pipe to Amethyst Mist." }),
        t(9, 1, "flask", { ports: [3], flaskName: "Amethyst Mist", reqCharge: "amethyst", reqCondense: true, elixirColor: "#cb7dff" }),

        // Stream 4: Amber-1 -> Valve -> Condenser -> Tide Gate 2 -> Rail 2 -> Flask 4 (9,5) / Vent (7,4)
        t(0, 5, "source", { ports: [1], vapor: true, temp: 90 }),
        t(1, 5, "valve", { ports: [1, 3], valveFlow: 1.0, solutionValve: 0.5, hintText: "Throttle the bottom Amber Valve to 50%." }),
        t(2, 5, "node", { charge: "amber", ports: [1, 3] }),
        t(3, 5, "straight", { rot: 0, solutionRot: 1, rotatable: true, hintText: "Connect Amber-1 East into the Condenser." }),
        t(4, 5, "condenser", { rot: 1, ports: [1, 3] }),
        t(5, 5, "tide_gate", { ports: [1, 3], calcifyStart: 15, calcifyDuration: 105 }),
        t(6, 5, "straight", { rot: 0, solutionRot: 1, rotatable: true, hintText: "Guide Amber-1 into Rail 2." }),
        t(7, 5, "rail", { railState: 0, railIn: 3, railOutA: 1, railOutB: 0, solutionRail: 0, hintText: "Rail 2 delivers Amber Heart (East) or vents excess heat North." }),
        t(8, 5, "straight", { rot: 0, solutionRot: 1, rotatable: true, hintText: "Align the final conduit into Amber Heart." }),
        t(9, 5, "flask", { ports: [3], flaskName: "Amber Heart", reqCharge: "amber", reqCondense: true, elixirColor: "#ffc95c" }),
        t(7, 4, "vent", { ports: [2] }),

        // Ancient Coral Pillars
        t(1, 1, "rock"),
        t(2, 1, "rock"),
        t(1, 2, "rock"),
        t(8, 4, "rock"),
      ],
    },
  ];
})(window);
