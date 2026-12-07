# Eloforge

Eloforge is a browser-based chess training application built with vanilla JavaScript, HTML, and CSS. It combines chess gameplay with training tools, opening data, drills, and chess-engine features.

## Creation

Eloforge was created using approximately 90% Gemini-generated code as a test to see what Gemini could do.

## Features

- Interactive chess board and gameplay
- Chess engine analysis and computer play
- Opening-book support
- ECO opening data
- Chess drills and practice tools
- Authentication support
- Responsive interface

## Repository structure

| File | Purpose |
| --- | --- |
| `index.html` | Main page and application layout |
| `style.css` | Application styling |
| `app.js` | Core application and user interface logic |
| `engine.js` | Chess engine integration and gameplay analysis |
| `drills.js` | Training and drill functionality |
| `book.js` | Opening-book handling |
| `auth.js` | Authentication-related functionality |
| `openings-eco.json` | ECO opening reference data |

## Running locally

Eloforge is a static web application. Because the project uses JavaScript modules or browser APIs in some environments, serve it through a local HTTP server rather than opening `index.html` directly.

From the repository root:

```bash
python3 -m http.server 8000
```

Then open:

```text
http://localhost:8000
```

Alternatively, use a static-server extension in your editor.

## Deployment

The repository is configured for GitHub Pages and can be deployed directly as a static site.

## Contributing

Contributions are welcome. Fork the repository, create a branch for your change, and submit a pull request.

## License

No license has been added to this repository yet.
