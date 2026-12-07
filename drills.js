// 1800 Elo Academy Curriculum & Mistake Refutations (24 Drills)
const DRILL_CURRICULUM = {
  openings: [
    {
      id: "op_1",
      title: "Italian Game: Punishing 3...Nf6",
      elo: "1150 Elo",
      color: "w",
      fen: "r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4",
      line: ["Ng5", "d5", "exd5"],
      desc: "Black played 3...Nf6 instead of 3...Bc5. Immediately target the weak f7 pawn with your Knight, then open the center.",
      hint: "Jump your Knight to g5 to combine with your Bishop on f7.",
      refutations: {
        "Nc3": "Too passive! 4. Nc3 allows Black to equalize easily with 4...Nxe4.",
        "d3": "Solid, but misses the chance to punish Black's move order with 4. Ng5."
      },
      explanation: "4. Ng5 forces Black into an awkward defense. After 4...d5 5. exd5, White holds a lasting initiative."
    },
    {
      id: "op_2",
      title: "Queen's Gambit: Carlsbad Tension",
      elo: "1400 Elo",
      color: "w",
      fen: "rnbqkbnr/ppp2ppp/4p3/3p4/2PP4/8/PP2PPPP/RNBQKBNR w KQkq - 0 3",
      line: ["Nc3", "Nf6", "cxd5"],
      desc: "Maintain central tension with Nc3 first before releasing with cxd5 so Black cannot comfortably recapture with a piece.",
      hint: "Develop your Queenside Knight to c3.",
      refutations: {
        "cxd5": "Trading too early lets Black play 3...exd5 without committing their Knight."
      },
      explanation: "Nc3 followed by cxd5 leads to the Carlsbad structure, setting up White's Queenside minority attack."
    },
    {
      id: "op_3",
      title: "Sicilian Najdorf: English Attack",
      elo: "1650 Elo",
      color: "w",
      fen: "rnbqkb1r/1p2pppp/p2p1n2/8/3NP3/2N5/PPP2PPP/R1BQKB1R w KQkq - 0 6",
      line: ["Be3", "e5", "Nb3"],
      desc: "Against the Sicilian Najdorf (5...a6), 1700+ players deploy the English Attack: Be3, f3, Qd2, and O-O-O.",
      hint: "Develop your dark-squared Bishop to e3.",
      refutations: {
        "Bc4": "In the Najdorf, Bc4 runs into ...e6 and ...b5 with tempo."
      },
      explanation: "6. Be3 controls d4 and prepares a kingside pawn storm. Retreating Nb3 eyes d5 and c5."
    },
    {
      id: "op_4",
      title: "Playing Black: Caro-Kann Advance Break",
      elo: "1750 Elo",
      color: "b",
      fen: "rnbqkbnr/pp2pppp/2p5/3pP3/3P4/8/PPP2PPP/RNBQKBNR b KQkq - 0 3",
      line: ["Bf5", "Nf3", "e6"],
      desc: "White pushed 3. e5 to gain space. Before locking in your light-squared Bishop with ...e6, activate it outside the pawn chain!",
      hint: "Develop your light-squared Bishop to f5 before playing ...e6.",
      refutations: {
        "e6": "Playing ...e6 first traps your c8-Bishop behind your own pawns."
      },
      explanation: "3...Bf5! solves the Caro-Kann's main strategic problem, giving Black a solid setup."
    },
    {
      id: "op_5",
      title: "Ruy Lopez: Morphy Defense Principle",
      elo: "1500 Elo",
      color: "b",
      fen: "r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3",
      line: ["a6", "Ba4", "Nf6"],
      desc: "Ask White's Bishop its intentions right away with 3...a6 so you always have the option to break the pin with ...b5.",
      hint: "Challenge the b5-Bishop with your a-pawn.",
      refutations: {
        "Bc5": "Allows White to build a strong center with c3 and d4."
      },
      explanation: "3...a6 forces Ba4 and sets up flexible development with ...Nf6."
    },
    {
      id: "op_6",
      title: "French Defense: Challenging the Center",
      elo: "1600 Elo",
      color: "b",
      fen: "rnbqkbnr/ppp2ppp/4p3/3pP3/3P4/8/PPP2PPP/RNBQKBNR b KQkq - 0 3",
      line: ["c5", "c3", "Nc6"],
      desc: "When White locks the center with e5, immediately undermine the base of their pawn chain at d4!",
      hint: "Strike at d4 with your c-pawn.",
      refutations: {
        "Nc6": "Blocking your c-pawn makes it much harder to challenge White's center."
      },
      explanation: "3...c5! is the thematic French counterblow against White's d4 pawn."
    }
  ],

  tactics: [
    {
      id: "tac_1",
      title: "Overloaded Defender & Deflection",
      elo: "1300 Elo",
      color: "w",
      fen: "2r3k1/5ppp/8/8/8/2Q5/5PPP/3R2K1 w - - 0 1",
      line: ["Qxc8+", "Rxc8", "Rd8#"],
      desc: "Black's Rook on c8 is overloaded defending both the c-file and the 8th rank. Deflect it with a forcing sacrifice!",
      hint: "Sacrifice your Queen on c8 with check.",
      refutations: {
        "Rd8+": "Close, but Black simply plays 1...Rxd8."
      },
      explanation: "1. Qxc8+! Rxc8 2. Rd8# is a textbook deflection combination."
    },
    {
      id: "tac_2",
      title: "Greek Gift Sacrifice (Bxh7+)",
      elo: "1550 Elo",
      color: "w",
      fen: "r1bq1rk1/pppn1ppp/4p3/3p4/3P4/2NBPN2/PP3PPP/R1BQK2R w KQ - 0 8",
      line: ["Bxh7+", "Kxh7", "Ng5+"],
      desc: "Black lacks a Knight on f6 to defend h7, and your Knight can jump to g5 with check. Launch the Greek Gift!",
      hint: "Sacrifice your Bishop on h7, then jump your Knight to g5.",
      refutations: {
        "Ng5+": "Playing Ng5+ first lets Black respond with ...g6."
      },
      explanation: "1. Bxh7+ Kxh7 2. Ng5+! opens the diagonal for White's Queen to join the attack."
    },
    {
      id: "tac_3",
      title: "Zwischenzug (In-Between Check)",
      elo: "1700 Elo",
      color: "w",
      fen: "3r2k1/pp3ppp/2p5/4q3/4P3/2P2N2/PP3PPP/3R2K1 w - - 0 1",
      line: ["Rxd8+", "Qe8", "Rxe8#"],
      desc: "Black's Queen is attacking your Knight, and the Rooks face off on the d-file. Use a forcing in-between check!",
      hint: "Check Black's King on d8 first—Black is forced to block.",
      refutations: {
        "Nxe5": "Greedy! Capturing the Queen immediately allows 1...Rxd1# back-rank checkmate."
      },
      explanation: "1. Rxd8+ forces 1...Qe8, leading to 2. Rxe8#."
    },
    {
      id: "tac_4",
      title: "7th Rank Invasion & Forking Targets",
      elo: "1800 Elo",
      color: "w",
      fen: "2r3k1/1p3ppp/p7/8/8/1B6/PP3PPP/4R1K1 w - - 0 1",
      line: ["Re7", "Rf8", "Rxb7"],
      desc: "Your Rook is active on the e-file while Black's Rook is passive. Invade the 7th rank to attack weak targets!",
      hint: "Step your Rook onto the 7th rank (e7).",
      refutations: {
        "Re8+": "1. Re8+ trades Rooks (1...Rxe8) instead of keeping pressure."
      },
      explanation: "1. Re7! attacks f7 and b7. After 1...Rf8, 2. Rxb7 wins a pawn with dominance."
    },
    {
      id: "tac_5",
      title: "Discovered Attack on the Uncastled King",
      elo: "1450 Elo",
      color: "w",
      fen: "r1bqk2r/pppp1ppp/2n5/4N3/2B1n3/8/PPPP1PPP/RNBQ1RK1 w kq - 0 6",
      line: ["Nxc6", "dxc6", "Re1"],
      desc: "Win clean structure and pin Black's central Knight against their uncastled King on the e-file.",
      hint: "Capture the c6-Knight first, then pin on the e-file.",
      refutations: {
        "Re1": "Black plays 1...Nxe5 and escapes cleanly."
      },
      explanation: "1. Nxc6 dxc6 2. Re1 pins the e4-Knight to the uncastled King."
    },
    {
      id: "tac_6",
      title: "Smothered Mate Pattern",
      elo: "1780 Elo",
      color: "w",
      fen: "6rk/6pp/7N/8/8/8/8/6K1 w - - 0 1",
      line: ["Nf7#"],
      desc: "Black's King is completely boxed in by its own Rook and pawns. Deliver a clean smothered mate!",
      hint: "Jump the Knight to f7.",
      refutations: {},
      explanation: "1. Nf7# is a classic smothered checkmate."
    }
  ],

  strategy: [
    {
      id: "str_1",
      title: "Seizing the d5 Outpost",
      elo: "1450 Elo",
      color: "w",
      fen: "r2q1rk1/pp2ppbp/2np1np1/8/3PP3/2N1BP2/PP1Q2PP/R3KB1R w KQ - 0 10",
      line: ["Nd5", "Nxd5", "exd5"],
      desc: "An outpost is a square no enemy pawn can attack. Plant your Knight on d5 to cramp Black's position!",
      hint: "Leap your c3-Knight into the d5 outpost.",
      refutations: {
        "d5": "Pushing d5 hands the e5 square to Black's Knight."
      },
      explanation: "10. Nd5! gains space and opens the e-file after 10...Nxd5 11. exd5."
    },
    {
      id: "str_2",
      title: "Color Complex & Pawn Fixing",
      elo: "1600 Elo",
      color: "w",
      fen: "2r2rk1/pp2ppbp/2np2p1/8/2P1P3/2N1B3/PP2BPPP/2R2RK1 w - - 0 13",
      line: ["b3", "Rfd8", "Nd5"],
      desc: "Support your c4 pawn with b3 so your Queenside is solid before centralizing.",
      hint: "Play b3 to anchor your c4 pawn.",
      refutations: {
        "c5": "Pushing c5 prematurely relieves pressure and activates Black's g7-Bishop."
      },
      explanation: "13. b3 secures the c4 pawn, freeing your pieces to coordinate."
    },
    {
      id: "str_3",
      title: "7th Rank Rook Infiltration",
      elo: "1700 Elo",
      color: "w",
      fen: "3r2k1/pp3ppp/4p3/8/8/4P3/PP3PPP/2R3K1 w - - 0 20",
      line: ["Rc7", "Rd1+", "Kf2"],
      desc: "In Rook endgames, Rook activity is everything. Invade the 7th rank immediately!",
      hint: "Play Rc7 to attack b7 and cut off Black's King.",
      refutations: {
        "Kf1": "Too slow! Gives Black time to activate."
      },
      explanation: "1. Rc7! dominates the 7th rank even after 1...Rd1+ 2. Kf2."
    },
    {
      id: "str_4",
      title: "Prophylaxis: Stopping the Break",
      elo: "1800 Elo",
      color: "w",
      fen: "r1bq1rk1/pp1n1ppp/2pbpn2/8/2PP4/2N1PN2/PP2BPPP/R1BQ1RK1 w - - 0 8",
      line: ["Qc2", "e5", "Rd1"],
      desc: "Black wants ...e5 to free their game. Prepare Qc2 and Rd1 to meet ...e5 favorably!",
      hint: "Develop your Queen to c2 to eye e4 and connect Rooks.",
      refutations: {
        "d5": "Closing the center with d5 relieves pressure on Black."
      },
      explanation: "8. Qc2! is classic prophylaxis—controlling e4 and preparing Rd1."
    },
    {
      id: "str_5",
      title: "Minority Attack Preparation",
      elo: "1680 Elo",
      color: "w",
      fen: "r2q1rk1/pp1nbppp/2p1pn2/3p4/3P4/2NBPN2/PP3PPP/R1BQ1RK1 w - - 0 9",
      line: ["Rb1", "a5", "a3"],
      desc: "Prepare b4-b5 to create a backward pawn weakness on Black's Queenside.",
      hint: "Support the b-pawn advance with Rb1.",
      refutations: {},
      explanation: "Rb1 prepares b4 and b5 to weaken Black's c6 pawn."
    },
    {
      id: "str_6",
      title: "Good Knight vs Bad Bishop",
      elo: "1760 Elo",
      color: "w",
      fen: "4k3/pp1b1ppp/2p1p3/4P3/3P4/2N5/PP3PPP/4K3 w - - 0 1",
      line: ["Ne4", "Ke7", "Nd6"],
      desc: "Black's Bishop is locked behind its own pawns. Route your Knight to the dominant d6 outpost!",
      hint: "Bring your Knight toward d6 via e4.",
      refutations: {},
      explanation: "1. Ne4 followed by Nd6 paralyzes Black's Queenside and bad Bishop."
    }
  ],

  endgames: [
    {
      id: "end_1",
      title: "King & Pawn: Direct Opposition",
      elo: "1350 Elo",
      color: "w",
      fen: "4k3/8/4K3/4P3/8/8/8/8 w - - 0 1",
      line: ["Kd6", "Kd8", "e6"],
      desc: "Never push a lone pawn before your King leads the way. Outflank Black's King!",
      hint: "Step diagonally forward with Kd6.",
      refutations: {
        "e6": "Pushing 1. e6+ too early allows 1...Ke8."
      },
      explanation: "1. Kd6! Kd8 2. e6 leads cleanly to promotion."
    },
    {
      id: "end_2",
      title: "Lucena Position (Building a Bridge)",
      elo: "1700 Elo",
      color: "w",
      fen: "1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1",
      line: ["Rc4", "Ra1", "Rd4+"],
      desc: "Lift your Rook to the 4th rank so it can shield your King from vertical checks.",
      hint: "Lift your Rook to c4 (4th rank).",
      refutations: {
        "Kc7": "Stepping out immediately allows endless checks from the 2nd rank."
      },
      explanation: "1. Rc4! prepares to shield your King and promote the b-pawn."
    },
    {
      id: "end_3",
      title: "Philidor Defense (3rd Rank Cut-Off)",
      elo: "1750 Elo",
      color: "w",
      fen: "8/8/8/8/4k3/4p3/4K3/2R5 w - - 0 1",
      line: ["Rc3", "Kd4", "Rxe3"],
      desc: "Keep your Rook on the 3rd rank to cut off Black's King.",
      hint: "Hold the 3rd rank with Rc3.",
      refutations: {
        "Rc8": "Going to the 8th rank too early lets Black's King advance."
      },
      explanation: "1. Rc3! holds the 3rd rank and wins the pawn if Black plays 1...Kd4."
    },
    {
      id: "end_4",
      title: "Rule of the Square (Outside Passed Pawn)",
      elo: "1800 Elo",
      color: "w",
      fen: "8/8/8/p7/8/8/6P1/6K1 w - - 0 1",
      line: ["Kf2", "a4", "Ke2"],
      desc: "March your King toward the Queenside immediately to catch Black's passed pawn.",
      hint: "Move your King toward the Queenside with Kf2.",
      refutations: {
        "g4": "Pushing g4 wastes a critical tempo."
      },
      explanation: "1. Kf2! starts bringing the King across to stop Black's a-pawn."
    },
    {
      id: "end_5",
      title: "Rook Behind Passed Pawn",
      elo: "1600 Elo",
      color: "w",
      fen: "4k3/P7/8/8/8/8/8/R3K3 w - - 0 1",
      line: ["Kd2", "Kd7", "Kc3"],
      desc: "Your Rook is already ideally placed behind the passed pawn. Bring your King up to escort it!",
      hint: "Activate your King toward the pawn.",
      refutations: {},
      explanation: "With the Rook behind the pawn, bringing the King guarantees promotion."
    },
    {
      id: "end_6",
      title: "Triangulation Tempo Loss",
      elo: "1820 Elo",
      color: "w",
      fen: "8/8/3k4/3P4/3K4/8/8/8 w - - 0 1",
      line: ["Ke4", "Kd7", "Ke5"],
      desc: "Lose a tempo with your King to seize the critical outflanking square!",
      hint: "Step to e4 to outmaneuver Black's King.",
      refutations: {
        "Kc4": "Allows Black to mirror and hold the opposition."
      },
      explanation: "1. Ke4 Kd7 2. Ke5 seizes decisive control over d6 and f6."
    }
  ]
};
