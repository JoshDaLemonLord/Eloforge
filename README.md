# EloForge Chess

EloForge is a browser-based chess training application built with vanilla JavaScript, HTML, and CSS. It combines playable chess matches, adjustable bot opponents, engine-assisted feedback, structured drills, board-vision training, Elo tracking, and an optional Supabase-backed account system.

## Features

### Play

- Interactive board with drag-and-drop and click-to-move controls
- Five bot styles with configurable engine search depth
- Automatic bot selection based on the player's Elo
- Play as White, Black, or Random
- 3+2, 5+3, and 10+5 clock options
- Move history, board flipping, hints, PGN export, undo, FEN loading, and annotations
- Move quality feedback and a post-game accuracy summary
- Elo updates based on match results and opponent strength

### Train

- 1800 Elo Academy curriculum covering openings, tactics, strategy, and endgames
- Guided continuation drills with hints, solutions, and coach feedback
- Automatic review queue for missed drills and blunders
- Saved custom blunder drills generated from rated games
- 60-second board-vision sprint for coordinates, square colors, knight jumps, and diagonals
- Daily training streak and mastery progress

### Account and Leaderboard

- Local account fallback when no cloud backend is configured
- Optional Supabase authentication and cross-device progress sync
- Elo history and account profile information
- Club ladder with Master, Club, Rising, and Top 100 divisions

## Technology

- HTML5
- CSS3
- Vanilla JavaScript
- [chess.js](https://github.com/jhlywa/chess.js) for rules, move validation, FEN support, and PGN generation
- Optional Supabase REST and Auth endpoints for accounts, progress sync, and leaderboards
- `localStorage` for local progress and an offline-friendly account fallback

## Getting Started

EloForge is a static web application and has no build step.

### Run Locally

Clone the repository:

```bash
git clone https://github.com/JoshDaLemonLord/Eloforge.git
cd Eloforge
```

Start a local HTTP server:

```bash
python3 -m http.server 8000
```

Open [http://localhost:8000](http://localhost:8000) in your browser.

> Serving the project over HTTP is recommended because the application uses browser APIs and external scripts.

### Use the Live Application

The repository can also be deployed as a static site with GitHub Pages.

## Project Structure

| File | Purpose |
| --- | --- |
| `index.html` | Application layout and interface markup |
| `style.css` | Visual themes, board presentation, and responsive styling |
| `app.js` | Board interactions, gameplay, practice modes, Elo, and application state |
| `engine.js` | Position evaluation, bot profiles, move selection, and Elo calculations |
| `drills.js` | Opening, tactics, strategy, endgame, and review curriculum |
| `book.js` | Opening-book move lookup |
| `auth.js` | Local accounts and optional Supabase authentication/progress sync |
| `openings-eco.json` | ECO opening reference data |

## Controls

| Action | Control |
| --- | --- |
| Move a piece | Drag and drop or click source, then destination |
| Flip board | `F` or the **Flip** button |
| Request hint | `H` or the **Hint** button |
| Undo | `Z` or the **Undo** button |
| Move through history | Left/right arrow keys or history navigation buttons |
| Annotate a square | Right-click once for red, again for green, and again to clear |
| Draw an arrow | Right-click and drag between squares |

## Data and Storage

Progress is stored in the browser with `localStorage`, including:

- Elo rating and Elo history
- Solved drills
- Review queue
- Custom blunder positions
- Training streak
- Board theme and active account session

When Supabase configuration is available, signed-in users can synchronize progress across devices. Without cloud configuration or an active session, EloForge remains usable with browser-local data and local account storage.

## Deployment

EloForge requires no package installation or build process. Upload or publish the repository's static files to any static host. If using GitHub Pages, ensure Pages is configured to serve from the repository's selected branch and folder.

The current application loads `chess.js` from a CDN. Offline use therefore requires the CDN script to remain accessible or for it to be vendored locally.

## Contributing

Contributions are welcome.

1. Fork the repository.
2. Create a feature branch.
3. Make focused, well-tested changes.
4. Open a pull request describing the motivation, implementation, and testing performed.

Please avoid committing credentials or environment-specific account data.

## License

No license has been added to this repository. A license should be selected before using or distributing the project beyond personal or repository-hosted use.

## Acknowledgments

EloForge uses [chess.js](https://github.com/jhlywa/chess.js) for chess rules and notation, along with the chess community's standard ECO and PGN conventions for opening and game representation.