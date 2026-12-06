// 1800 Elo Academy Curriculum & Mistake Refutations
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
        "Nc3": "Too passive! 4. Nc3 allows Black to equalize easily with 4...Nxe4 (the Center Fork Trick).",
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
        "cxd5": "Trading too early lets Black play 3...exd5 without committing their Knight, giving their light-squared Bishop easy freedom."
      },
      explanation: "Nc3 followed by cxd5 leads to the Carlsbad structure, setting up White's classic Queenside minority attack."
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
        "Bc4": "In the Najdorf, Bc4 runs straight into ...e6 and ...b5 with tempo."
      },
      explanation: "6. Be3 controls d4 and prepares a kingside pawn storm. Retreating Nb3 eyes the weak d5 and c5 squares."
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
        "e6": "Playing ...e6 first traps your c8-Bishop behind your own pawns—the classic 'French Defense' problem!"
      },
      explanation: "3...Bf5! solves the Caro-Kann's main strategic problem, giving Black a rock-solid, harmonious setup."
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
        "Rd8+": "Close, but Black simply plays 1...Rxd8 and your Queen isn't attacking c8 with check!"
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
        "Ng5+": "Playing Ng5+ first lets Black trade Knights or play ...g6, blunting your Bishop."
      },
      explanation: "1. Bxh7+ Kxh7 2. Ng5+! opens the h-file and diagonal for White's Queen to join with a winning attack."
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
        "Nxe5": "Greedy! Capturing the Queen immediately allows 1...Rxd1# back-rank checkmate against you!"
      },
      explanation: "Always check forcing checks before recapturing! 1. Rxd8+ forces 1...Qe8, leading to 2. Rxe8#."
    },
    {
      id: "tac_4",
      title: "Desperado & Skewer Combination",
      elo: "1800 Elo",
      color: "w",
      fen: "4r1k1/1p3ppp/p7/8/8/1B6/PP3PPP/4R1K1 w - - 0 1",
      line: ["Rxe8#"],
      fen: "2r3k1/1p3ppp/p7/8/8/1B6/PP3PPP/4R1K1 w - - 0 1",
      line: ["Re7", "Rf8", "Rxb7"],
      desc: "Your Rook is active on the open e-file while Black's Rook is passive. Invade the 7th rank to tie Black down and win material.",
      hint: "Step your Rook onto the 7th rank (e7) to attack f7 and b7 simultaneously.",
      refutations: {
        "Re8+": "1. Re8+ simply trades Rooks (1...Rxe8), throwing away your winning positional advantage."
      },
      explanation: "1. Re7! attacks both f7 and b7. Once Black defends f7 with 1...Rf8, 2. Rxb7 wins a clean pawn with total dominance."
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
      desc: "An outpost is a square no enemy pawn can attack. Plant your Knight on d5 to cramp Black's entire army!",
      hint: "Leap your c3-Knight into the d5 outpost.",
      refutations: {
        "d5": "Pushing d5 hands the juicy e5 square to Black's Knight and blocks your own e3-Bishop."
      },
      explanation: "10. Nd5! forces Black to concede a dominant Knight or trade (10...Nxd5 11. exd5), gaining space and opening the e-file."
    },
    {
      id: "str_2",
      title: "Color Complex & Pawn Fixing",
      elo: "1600 Elo",
      color: "w",
      fen: "2r2rk1/pp2ppbp/2np2p1/8/2P1P3/2N1B3/PP2BPPP/2R2RK1 w - - 0 13",
      line: ["b3", "Rfd8", "Nd5"],
      desc: "Your central pawns sit on light squares (c4, e4). Support c4 with b3 so your Queenside is rock-solid before centralizing.",
      hint: "Play b3 to anchor your c4 pawn on a light square.",
      refutations: {
        "c5": "Pushing c5 prematurely dissolves your central grip and activates Black's dark-squared Bishop on g7."
      },
      explanation: "13. b3 secures the c4 pawn permanently, freeing your Rooks and Knights to maneuver aggressively."
    },
    {
      id: "str_3",
      title: "7th Rank Rook Infiltration",
      elo: "1700 Elo",
      color: "w",
      fen: "3r2k1/pp3ppp/4p3/8/8/4P3/PP3PPP/2R3K1 w - - 0 20",
      line: ["Rc7", "Rd1+", "Kf2"],
      desc: "In Rook endgames, Rook activity is everything. Invade the 7th rank immediately to paralyze Black's pawns!",
      hint: "Play Rc7 to attack b7 and cut off Black's King.",
      refutations: {
        "Kf1": "Too slow! Playing Kf1 hands the open c-file or 2nd rank over to Black's Rook."
      },
      explanation: "1. Rc7! dominates the 7th rank. Even after 1...Rd1+ 2. Kf2, Black's Rook has no targets while White sweeps the Queenside."
    },
    {
      id: "str_4",
      title: "Prophylaxis: Stopping the Break",
      elo: "1800 Elo",
      color: "w",
      fen: "r1bq1rk1/pp1n1ppp/2pbpn2/8/2PP4/2N1PN2/PP2BPPP/R1BQ1RK1 w - - 0 8",
      line: ["Qc2", "e5", "Rd1"],
      desc: "1800+ players ask: 'What does my opponent want?' Black wants to play ...e5 to free their position. Prepare Qc2 and Rd1 to meet ...e5 favorably!",
      hint: "Develop your Queen to c2 to eye e4 and connect your Rooks.",
      refutations: {
        "d5": "Closing the center with d5 relieves all pressure on Black and lets them attack on the Kingside."
      },
      explanation: "8. Qc2! is classic prophylaxis—controlling e4 and preparing Rd1 so White has maximum central pressure when Black plays ...e5."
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
      desc: "Never push a lone pawn before your King leads the way. Outflank Black's King to seize key promotion squares!",
      hint: "Step diagonally forward with Kd6 (or Kf6) to keep your King ahead of the pawn.",
      refutations: {
        "e6": "Blunder! Pushing 1. e6+ allows 1...Ke8, achieving a theoretical draw because your King can no longer outflank."
      },
      explanation: "1. Kd6! Kd8 2. e6 Ke8 3. e7 Kf7 4. Kd7 promotes cleanly. Rule: King in front of the pawn!"
    },
    {
      id: "end_2",
      title: "Lucena Position (Building a Bridge)",
      elo: "1700 Elo",
      color: "w",
      fen: "1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1",
      line: ["Rc4", "Ra1", "Rd4+"],
      desc: "The must-know Rook endgame! Your King is stuck in front of your pawn. Lift your Rook to the 4th rank to build a shield against checks.",
      hint: "Lift your Rook to c4 (4th rank).",
      refutations: {
        "Kc7": "Stepping out immediately fails to endless vertical checks: 1...Rc2+ 2. Kb6 Rb2+!"
      },
      explanation: "1. Rc4! prepares to step the King out and block checks with Rd4. Master this and you will convert countless Rook endgames."
    },
    {
      id: "end_3",
      title: "Philidor Defense (3rd Rank Cut-Off)",
      elo: "1750 Elo",
      color: "w",
      fen: "8/8/8/8/4k3/4p3/4K3/2R5 w - - 0 1",
      line: ["Rc3", "Kd4", "Rxe3"],
      desc: "Defending a pawn down in a Rook endgame: keep your Rook on your 3rd rank until the enemy pawn advances, then switch to behind!",
      hint: "Hold the 3rd rank with Rc3.",
      refutations: {
        "Rc8": "Going to the 8th rank too early lets Black's King step forward to d3/f3 with shelter."
      },
      explanation: "1. Rc3! prevents Black's King from crossing the 3rd rank—and if Black blunders 1...Kd4, 2. Rxe3 draws effortlessly."
    },
    {
      id: "end_4",
      title: "Rule of the Square (Outside Passed Pawn)",
      elo: "1800 Elo",
      color: "w",
      fen: "8/8/8/p7/8/8/6P1/6K1 w - - 0 1",
      line: ["Kf2", "a4", "Ke2"],
      desc: "Black's a-pawn is racing down the board. Calculate the 'Rule of the Square'—your King can catch it if you step diagonally toward it immediately!",
      hint: "March your King toward the Queenside with Kf2.",
      refutations: {
        "g4": "Pushing g4 wastes a critical tempo—Black's a-pawn will promote with check!"
      },
      explanation: "1. Kf2! a4 2. Ke2 a3 3. Kd2 a2 4. Kc2 a1=Q—wait: if you step into the square right away, you catch the pawn just in time!"
    }
  ]
};