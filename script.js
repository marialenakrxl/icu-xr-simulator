// HTML elements
const feedbackText = document.getElementById('feedbackText');
const scenarioText = document.getElementById('scenarioText');
const optionsArea = document.getElementById('optionsArea');

const helpBtn = document.getElementById('helpBtn');
const closeHelpBtn = document.getElementById('closeHelpBtn');
const helpPanel = document.getElementById('helpPanel');

const resetBtn = document.getElementById('resetBtn');
const saveEhrBtn = document.getElementById('saveEhrBtn');

const hrValue = document.getElementById('hrValue');
const spo2Value = document.getElementById('spo2Value');
const rrValue = document.getElementById('rrValue');
const bpValue = document.getElementById('bpValue');
const tempValue = document.getElementById('tempValue');
const scoreValue = document.getElementById('scoreValue');

const hotspotButtons = document.querySelectorAll(
    ".hotspot-monitor, .hotspot-patient, .hotspot-ventilator, .hotspot-ehr, .hotspot-call"
);

const monitorCanvas = document.getElementById('monitorCanvas');
const monitorCtx = monitorCanvas.getContext('2d');
const audioSound = document.getElementById('audioSound');

// Μεταβλητές εφαρμογής
let scenarioData = null;
let currentState = null;
let currentNode = null;
let audioPlaying = false;

let decisionPath = [];
let logs = [];
let waveformData = [];

const maxPoints = 100;

// Εκκίνηση εφαρμογής
window.addEventListener("DOMContentLoaded", () => {
    loadScenario();
    setInterval(simulateWaveform, 100);
});

// Φόρτωση σεναρίου από το JSON
async function loadScenario() {
    try {
        // Παίρνουμε την επιλογή του χρήστη
        const selectedScenario = document.getElementById("scenarioSelect").value;

        // Fetch του επιλεγμένου αρχείου JSON
        const response = await fetch(selectedScenario);
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        scenarioData = await response.json();

        // Αρχικοποίηση κατάστασης
        currentState = JSON.parse(JSON.stringify(scenarioData.initial_state));

        // Ενημέρωση EHR info box με fallback τιμές
        const ehrBox = document.querySelector(".ehr-info-box");
        ehrBox.innerHTML = `
          <h3>Στοιχεία Ασθενούς</h3>
          <p><strong>Κλίνη:</strong> ${currentState.bed_number ?? scenarioData.initial_state.bed_number ?? 1}</p>
          <p><strong>Περιστατικό:</strong> ${currentState.case_description ?? scenarioData.scenario_meta.title}</p>
          <p><strong>Τρέχουσα κατάσταση:</strong> ${currentState.status ?? 'Υπό παρακολούθηση'}</p>
        `;

        // Ενημέρωση UI
        updateVitalsUI();
        applyGlobalRules();

        // Εμφάνιση πρώτου node
        const firstNode = scenarioData.nodes[0];
        showNode(firstNode.id);

        // Feedback
        showFeedback("Το σενάριο φορτώθηκε. Παρατηρήστε τα ζωτικά σημεία και πατήστε Συνέχεια.");

    } catch (error) {
        console.error("Error loading scenario:", error);
        showFeedback("Σφάλμα κατά τη φόρτωση του σεναρίου. Παρακαλώ δοκιμάστε ξανά αργότερα.");
    }
}

// Event listener για το κουμπί Load Scenario
document.getElementById("loadScenarioBtn").addEventListener("click", loadScenario);

// Event listener για κουμπί load
document.getElementById("loadScenarioBtn").addEventListener("click", loadScenario);

// Εμφάνιση κόμβου και επιλογών
function showNode(nodeId) {
    const node = scenarioData.nodes.find(n => n.id === nodeId);
    if (!node) {
        console.error(`Node with id ${nodeId} not found`);
        showFeedback("Σφάλμα: Ο κόμβος δεν βρέθηκε.");
        return;
    }
    currentNode = node;
    scenarioText.textContent = node.text;
    optionsArea.innerHTML = '';
    logEvent("NODE_ENTER", node.id);

    if (node.type === "message") renderMessageNode(node);
    else if (node.type === "decision") renderDecisionNode(node);
    else if (node.type === "gate") renderGateNode(node);
    else if (node.type === "end") renderEndNode(node);

    if (node.type === "decision" && node.timeout) {
        if (currentNode.timeoutId) clearTimeout(currentNode.timeoutId);
        currentNode.timeoutId = setTimeout(() => {
            if (node.timeout.on_timeout_effects) applyEffects(node.timeout.on_timeout_effects);
            showFeedback(node.timeout.on_timeout_effects.toast || "Ο χρόνος για αυτή την επιλογή έχει λήξει.");
            showNode(node.timeout.next_node_id);
        }, node.timeout.seconds * 1000);
    }
}

// Message Node
function renderMessageNode(node) {
    const nextBtn = document.createElement("button");
    nextBtn.textContent = "Συνέχεια";
    nextBtn.className = "option-button";
    nextBtn.addEventListener("click", () => showNode(node.next_node_id));
    optionsArea.appendChild(nextBtn);
}

// Decision Node
function renderDecisionNode(node) {
    node.options.forEach(option => {
        const optionBtn = document.createElement("button");
        optionBtn.textContent = option.label;
        optionBtn.className = "option-button";
        optionBtn.addEventListener("click", () => selectOption(option));
        optionsArea.appendChild(optionBtn);
    });
}

function highlightInactiveHotspots() {
    hotspotButtons.forEach((btn) => {
        const hotspot = btn.dataset.hotspot;
        let interacted = false;

        if (hotspot === "monitor" && decisionPath.includes("Έλεγχος μόνιτορ ζωτικών")) interacted = true;
        else if (hotspot === "patient" && decisionPath.includes("Άμεση αξιολόγηση ασθενούς")) interacted = true;
        else if (hotspot === "ventilator" && decisionPath.includes("Αύξηση FiO2 στο 100%")) interacted = true;
        else if (hotspot === "ehr" && (currentState.flags.documentation_1_complete || currentState.flags.documentation_2_complete)) interacted = true;
        else if (hotspot === "call" && decisionPath.includes("Κλήση υπεύθυνου ιατρού")) interacted = true;

        if (!interacted) btn.classList.add("hotspot-pulse");
        else btn.classList.remove("hotspot-pulse");
    });
}

function selectOption(option) {
    if (currentNode && currentNode.timeoutId) {
        clearTimeout(currentNode.timeoutId);
        currentNode.timeoutId = null;
    }
    decisionPath.push(option.label);
    logEvent("OPTION_SELECTED", option.label);
    applyEffects(option.effects);
    highlightInactiveHotspots();
    showNode(option.next_node_id);
}

// Gate Node
function renderGateNode(node) {
    const gateBtn = document.createElement("button");
    gateBtn.textContent = "Έλεγχος τεκμηρίωσης EHR";
    gateBtn.className = "option-button";
    gateBtn.addEventListener("click", () => checkGate(node));
    optionsArea.appendChild(gateBtn);
}

function checkGate(node) {
    const requiredFields = getRequiredFieldsFromGate(node);
    let allFieldsFilled = true;

    requiredFields.forEach((fieldId) => {
        const fieldElement = document.getElementById(fieldId);
        if (!fieldElement || fieldElement.value.trim() === "") {
            allFieldsFilled = false;
            if (fieldElement) {
                fieldElement.style.border = "2px solid #dc2626";
                fieldElement.style.backgroundColor = "#fee2e2";
            }
        } else {
            fieldElement.style.border = "";
            fieldElement.style.backgroundColor = "";
        }
    });

    if (!allFieldsFilled) {
        showFeedback(node.feedback_blocked);
        document.getElementById("ehrPanel").scrollIntoView({ behavior: "smooth" });
        return;
    }

    requiredFields.forEach((fieldId) => {
        const fieldElement = document.getElementById(fieldId);
        if (fieldElement) {
            fieldElement.style.border = "";
            fieldElement.style.backgroundColor = "";
        }
    });

    showFeedback(node.feedback_success);
    applyEffects(node.effects_on_pass);
    logEvent("EHR_SUBMIT", "Gate passed: " + node.id);
    highlightInactiveHotspots();
    showNode(node.next_node_id);
}

function getRequiredFieldsFromGate(node) {
    const fields = [];
    node.gate_requirements.required_forms.forEach((form) => {
        form.fields.forEach((field) => fields.push(field));
    });
    return fields;
}

// End Node
function renderEndNode(node) {
    optionsArea.innerHTML = '';
    const debrief = document.createElement("div");
    debrief.className = "debrief-box";

    const gate1Status = currentState.flags.documentation_1_complete ? "✅ Ολοκληρώθηκε" : "❌ Δεν ολοκληρώθηκε";
    const gate2Status = currentState.flags.documentation_2_complete ? "✅ Ολοκληρώθηκε" : "❌ Δεν ολοκληρώθηκε";

    debrief.innerHTML = `
    <h3>Απολογισμός Σεναρίου</h3>
    <p><strong>Τελικό Score:</strong> ${currentState.current_score}</p>
    <p><strong>Διαδρομή αποφάσεων:</strong></p>
    <ol>
      ${decisionPath.map((decision) => `<li>${decision}</li>`).join("")}
    </ol>
    <p><strong>Gate 1 (EHR Αξιολόγηση/Παρέμβαση):</strong> ${gate1Status}</p>
    <p><strong>Gate 2 (Καταγραφή επικοινωνίας):</strong> ${gate2Status}</p>
  `;
    optionsArea.appendChild(debrief);

    const exportBtn = document.createElement("button");
    exportBtn.textContent = "Export Log JSON";
    exportBtn.className = "option-button";
    exportBtn.addEventListener("click", exportLogs);
    optionsArea.appendChild(exportBtn);

    showFeedback("Το σενάριο ολοκληρώθηκε. Δείτε τον απολογισμό.");
}

// Effects
function applyEffects(effects) {
    if (!effects) return;

    if (effects.score_delta) currentState.current_score += effects.score_delta;

    if (effects.vitals_update) {
        Object.keys(effects.vitals_update).forEach((key) => {
            currentState.vitals[key] = effects.vitals_update[key];
        });
        logEvent("VITALS_CHANGE", JSON.stringify(effects.vitals_update));
    }

    if (effects.state_update) {
        Object.keys(effects.state_update).forEach((path) => {
            setNestedValue(currentState, path, effects.state_update[path]);
        });
    }

    if (effects.toast) showFeedback(effects.toast);

    updateVitalsUI();
    applyGlobalRules();
}

function setNestedValue(object, path, value) {
    const keys = path.split(".");
    let current = object;
    for (let i = 0; i < keys.length - 1; i++) current = current[keys[i]];
    current[keys[keys.length - 1]] = value;
}

// Global Rules
function applyGlobalRules() {
    const spo2 = currentState.vitals.spo2;
    if (spo2 < 90) {
        spo2Value.classList.add("danger-value");
        document.querySelector(".hotspot-monitor").classList.add("alarm");
        showFeedback("ΣΥΝΑΓΕΡΜΟΣ: SpO2 κάτω από 90%.");
    } else {
        spo2Value.classList.remove("danger-value");
        document.querySelector(".hotspot-monitor").classList.remove("alarm");
    }
}

// Update UI
function updateVitalsUI() {
    hrValue.textContent = currentState.vitals.hr;
    spo2Value.textContent = currentState.vitals.spo2;
    rrValue.textContent = currentState.vitals.rr;
    bpValue.textContent = currentState.vitals.bp;
    tempValue.textContent = currentState.vitals.temp;
    scoreValue.textContent = currentState.current_score;
}

// Hotspot buttons feedback
hotspotButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
        const hotspot = btn.dataset.hotspot;
        logEvent("HOTSPOT_CLICK", hotspot);
        switch (hotspot) {
            case 'monitor':
                showFeedback("Αυτό είναι το monitor. Εδώ μπορείτε να δείτε τα ζωτικά σημεία του ασθενούς σε πραγματικό χρόνο.");
                break;
            case 'patient':
                showFeedback("Αυτό είναι το κρεβάτι του ασθενούς. Εδώ βρίσκεται ο ασθενής και μπορείτε να αλληλεπιδράσετε μαζί του.");
                break;
            case 'ventilator':
                showFeedback("Αυτό είναι το βεντιλατόριο. Βοηθά τον ασθενή να αναπνεύσει παρέχοντας μηχανική υποστήριξη αναπνοής.");
                break;
            case 'ehr':
                showFeedback("Αυτό είναι το ηλεκτρονικό ιατρικό αρχείο (EHR). Περιέχει στοιχεία του ασθενούς, ζωτικά σημεία, παρεμβάσεις και πεδία τεκμηρίωσης.");
                break;
            case 'call':
                showFeedback("Αυτό είναι το κουμπί κλήσης. Χρησιμοποιείται για ειδοποίηση του υπεύθυνου ιατρού ή του προσωπικού σε περίπτωση ανάγκης.");
                break;
            default:
                showFeedback("");
        }
    });
});

// Ehr save button
saveEhrBtn.addEventListener('click', () => {
    logEvent("EHR_SUBMIT", "Manual save");
    showFeedback("Το EHR έχει αποθηκευτεί. Μπορείτε να συνεχίσετε με τις επόμενες ενέργειες.");
});

// Help panel
helpBtn.addEventListener('click', () => helpPanel.classList.remove('hidden'));
closeHelpBtn.addEventListener('click', () => helpPanel.classList.add('hidden'));

// Reset button
resetBtn.addEventListener('click', () => location.reload());

// Logging
function logEvent(type, details) {
    const log = {
        timestamp: new Date().toLocaleTimeString(),
        type: type,
        details: details,
        current_node: currentNode ? currentNode.id : null,
        vitals: currentState ? currentState.vitals : null,
        score: currentState ? currentState.current_score : null
    };
    logs.push(log);
}

function exportLogs() {
    const data = JSON.stringify(logs, null, 2);
    const blob = new Blob([data], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "icu_simulation_log.json";
    link.click();
    URL.revokeObjectURL(url);
}

// Feedback function
function showFeedback(message) {
    feedbackText.textContent = message;
}

// ======= Ενημερωμένο Waveform =======
function simulateWaveform() {
    const vitals = currentState.vitals;

    // Υπολογισμός Y για SpO2
    const baseY = 20 + ((100 - vitals.spo2) / 100) * (monitorCanvas.height - 40); //monitorCanvas.height - (vitals.spo2 / 100) * monitorCanvas.height;
    const noise = Math.random() * 6 - 3; // πιο smooth τυχαία διακύμανση
    const y = baseY + noise;

    waveformData.push(y);

    if (waveformData.length > maxPoints) waveformData.shift();

    // Καθαρισμός καμβά
    monitorCtx.fillStyle = "#1f2933";
    monitorCtx.fillRect(0, 0, monitorCanvas.width, monitorCanvas.height);

    // Σχεδίαση γραμμής
    monitorCtx.beginPath();
    monitorCtx.lineWidth = 3;
    monitorCtx.strokeStyle = vitals.spo2 < 90 ? "#dc2626" : "#10b981";

    waveformData.forEach((point, index) => {
        const x = (index / maxPoints) * monitorCanvas.width;
        if (index === 0) monitorCtx.moveTo(x, point);
        else monitorCtx.lineTo(x, point);
    });

    monitorCtx.stroke();

    // Ηχητικός συναγερμός
    if (vitals.spo2 < 90 && !audioPlaying) {
        audioPlaying = true;
        audioSound.currentTime = 0;
        audioSound.play();
    } else if (vitals.spo2 >= 90 && audioPlaying) {
        audioSound.pause();
        audioPlaying = false;
    }
}