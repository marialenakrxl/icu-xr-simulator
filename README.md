# ICU XR Simulator — Interactive Clinical Decision-Tree Simulation

**[Live Demo — Try the Simulation in Your Browser](https://marialenakrxl.github.io/icu-xr-simulator/)**

A browser-based Intensive Care Unit (ICU) simulation tool built with vanilla **HTML5, CSS3, JavaScript, and JSON**. Developed as a capstone project for the *Human-Computer Interaction (HCI)* university course at the University of West Attica, the application combines an interactive hotspot environment, a data-driven decision-tree engine, and a simulated Electronic Health Record (EHR) module with mandatory documentation gates.

## Key Features
* **Interactive ICU Scene & Hotspots:** 5 clickable environmental hotspots (*Vital Signs Monitor, Patient/Bed, Ventilator, EHR Terminal, Call Button*) with visual pulse indicators and contextual feedback.
* **Data-Driven Decision-Tree Engine:** Parses modular JSON scenarios (`Hypoxia` and `Cardiac` emergencies) supporting message, decision, validation gate, and debriefing nodes, complete with branching paths and timeout rules.
* **Real-Time Vital Signs & Canvas Waveform:** Dynamically updates patient vitals (`HR`, `SpO2`, `RR`, `BP`, `Temp`), renders a real-time SpO2 waveform on HTML5 Canvas, and triggers visual/audio alarms (`alert.mp3`) when `SpO2 < 90%`.
* **EHR Module & Documentation Gates:** Enforces HCI error-prevention principles by blocking scenario progression until required clinical assessment, intervention (`FiO2`), and communication fields are documented.
* **Action Logging & Debriefing:** Tracks user interactions (`NODE_ENTER`, `HOTSPOT_CLICK`, `OPTION_SELECTED`, `EHR_SUBMIT`, `VITALS_CHANGE`), displays a final score and decision path summary, and supports exporting session telemetry as JSON.

## Tech Stack
* **Frontend:** HTML5 (Canvas), CSS3 (Responsive Panel Layout & Animations), Vanilla JavaScript (ES6+)
* **Data & Configuration:** JSON (Scenario definitions & exported telemetry logs)

## How to Run Locally
Because the app fetches local .json scenario files via JavaScript, serve it using a local HTTP server:

* **Oprion 1 - VS Code Live Server:**
  1. Open the project folder in VS Code.
  2. Right-click index.html and select Open with Live Server.

* **Oprion 2 - Python HTTP Server:**
  1. python -m http.server 8000
  2. Then open http://localhost:8000 in your browser.

## Extending with New Scenarios
New clinical cases can be added without modifying the core codebase by creating a new .json file following the node schema (message, decision, gate, end) and registering it in the scenario selector dropdown in index.html.

## Repository Structure
```text
icu-xr-simulator/
│
├── index.html          # Main application layout, panels, hotspots, and EHR forms
├── style.css           # Styling, visual alerts, and pulse animations
├── script.js           # Decision-tree engine, state management, waveform & logging
├── scenario.json       # Hypoxia emergency scenario
├── scenario2.json      # Cardiac emergency scenario
├── alert.mp3           # Critical SpO2 audio alarm
├── assets/
│   └── meth_static.png # ICU environment scene
├── images/
│   └── main_screen.png
│   └── ehr_panel.png
└── README.md
