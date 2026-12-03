# NetDoctor: Intelligent Hospital Network Diagnosis, Prediction & Recovery System

> **NetDoctor** is an educational hospital-network digital twin and intelligent diagnosis, prediction, and autonomous recovery platform. It provides Computer Networks engineers, clinical biomedical IT teams, and students with an interactive environment to model hospital topologies, simulate packet flows, inject faults, detect anomalies, calculate device risk scores, and plan multi-criteria network recovery.

---

## 🏥 Architectural Overview

```
                      ┌──────────────────────────────────────┐
                      │    React + Vite Client (Port 3000)   │
                      │  Tailwind CSS • React Flow • Recharts│
                      └──────────────────┬───────────────────┘
                                         │ Axios REST API
                                         ▼
                      ┌──────────────────────────────────────┐
                      │    Express / Node.js (Port 5000)     │
                      │     Route Handlers & Controllers     │
                      └──────────────────┬───────────────────┘
                                         │
        ┌────────────────────────────────┼───────────────────────────────┐
        ▼                                ▼                               ▼
┌──────────────┐                 ┌───────────────┐               ┌───────────────┐
│ Graph Engine │                 │ Diagnostics   │               │ Predictive ML │
│  • Dijkstra  │                 │  • 10 Faults  │               │  • Z-Scores   │
│  • BFS / DFS │                 │  • Service SLA│               │  • Risk Scores│
│  • Multi-Path│                 │  • Recovery   │               │  • QoS Engine │
└──────────────┘                 └───────────────┘               └───────────────┘
                                         │
                                         ▼
                      ┌──────────────────────────────────────┐
                      │    MongoDB (Mongoose ODM)            │
                      │  Networks • Incidents • Metrics      │
                      └──────────────────────────────────────┘
```

---

## 📂 Project Directory Structure

```text
netdoctor/
├── client/                                 # React Frontend (Vite)
│   ├── public/
│   ├── src/
│   │   ├── api/                            # Axios API Service Modules
│   │   │   ├── analytics.js                # Health, Diagnostics, Risk, Anomaly APIs
│   │   │   ├── client.js                   # Unified Axios client with interceptors
│   │   │   ├── incidents.js                # Audit logs and incident tracking
│   │   │   ├── networks.js                 # Network CRUD & demo reset
│   │   │   ├── scenarios.js                # Digital twin scenario management
│   │   │   └── simulation.js               # Packet flow & failure injection
│   │   ├── components/
│   │   │   ├── common/                     # Reusable UI Components
│   │   │   │   ├── ConfirmDialog.jsx       # Modal dialog for critical actions
│   │   │   │   ├── EmptyState.jsx          # Illustrated empty states
│   │   │   │   ├── LoadingSpinner.jsx      # High-contrast spinner with pulse
│   │   │   │   ├── MetricCard.jsx          # Telemetry metric tiles
│   │   │   │   └── StatusBadge.jsx         # Status pills with live glow
│   │   │   ├── layout/                     # Application Shell
│   │   │   │   ├── Layout.jsx              # Shell container with Sidebar & TopBar
│   │   │   │   ├── Sidebar.jsx             # Collapsible navy NOC navigation
│   │   │   │   └── TopBar.jsx              # Status indicators & network switch
│   │   │   └── topology/                   # React Flow Canvas
│   │   │       ├── CustomNodes.jsx         # 7 custom node types (PC, Router, Switch, etc.)
│   │   │       ├── LinkInspector.jsx       # Link latency, bandwidth & state editor
│   │   │       └── NodeInspector.jsx       # Node hardware & IP inspector panel
│   │   ├── context/
│   │   │   ├── NetworkContext.jsx          # Live network state with fallback topology
│   │   │   └── ThemeContext.jsx            # Dark/light theme context provider
│   │   ├── hooks/
│   │   │   ├── useNetwork.js               # Network topology statistics hook
│   │   │   └── useSimulation.js            # Live packet animation controller hook
│   │   ├── pages/                          # 10 Dedicated Module Views
│   │   │   ├── AnomalyDetection.jsx        # 3σ Z-score anomaly detector & charts
│   │   │   ├── Dashboard.jsx               # NOC operations center & health gauge
│   │   │   ├── Diagnostics.jsx             # Rule-based fault finding & evidence
│   │   │   ├── IncidentHistory.jsx         # Incident timeline, CSV & PDF export
│   │   │   ├── LearningMode.jsx            # 5 Clinical troubleshooting challenges
│   │   │   ├── NetworkBuilder.jsx          # Drag-and-drop React Flow canvas
│   │   │   ├── PacketSimulator.jsx         # Hop-by-hop packet transmission & TTL
│   │   │   ├── RecoveryPlanner.jsx         # Multi-criteria path optimization
│   │   │   ├── Scenarios.jsx               # Disaster simulation & digital twins
│   │   │   └── Settings.jsx                # QoS priorities & simulation tuning
│   │   ├── utils/
│   │   │   └── formatters.js               # Latency, bandwidth & timestamp utilities
│   │   ├── App.jsx                         # Top-level React Router configuration
│   │   ├── index.css                       # Tailwind directives & React Flow styling
│   │   └── main.jsx                        # React root entry
│   ├── index.html
│   ├── package.json
│   ├── postcss.config.js
│   ├── tailwind.config.js
│   └── vite.config.js
│
├── server/                                 # Node.js / Express Backend
│   ├── src/
│   │   ├── algorithms/                     # Pure Computer Networks Algorithms
│   │   │   ├── bfs.js                      # BFS/DFS connectivity & components
│   │   │   ├── dijkstra.js                 # Dijkstra & Yen's K-shortest paths
│   │   │   └── ipValidation.js             # Bitwise IPv4 & CIDR subnet validator
│   │   ├── config/
│   │   │   ├── db.js                       # Mongoose MongoDB connection
│   │   │   └── index.js                    # Environment configuration loader
│   │   ├── controllers/                    # Business Logic Controllers
│   │   │   ├── analyticsController.js      # Health, anomaly, risk & SLA endpoints
│   │   │   ├── incidentController.js       # Incident history, pagination & reports
│   │   │   ├── networkController.js        # Topology CRUD & demo seeding
│   │   │   ├── scenarioController.js       # Snapshot & what-if management
│   │   │   └── simulationController.js     # Packet routing & fault injection
│   │   ├── middleware/
│   │   │   └── errorHandler.js             # Centralized JSON error handler
│   │   ├── models/                         # Mongoose Data Schemas
│   │   │   ├── Incident.js                 # Outage audit records
│   │   │   ├── MetricSample.js             # Time-series telemetry telemetry
│   │   │   ├── Network.js                  # Topology, nodes, links & clinical services
│   │   │   ├── Scenario.js                 # Disaster simulation snapshots
│   │   │   └── index.js                    # Model registry
│   │   ├── routes/                         # Express Route Definitions
│   │   │   ├── analytics.js
│   │   │   ├── incidents.js
│   │   │   ├── networks.js
│   │   │   ├── scenarios.js
│   │   │   └── simulation.js
│   │   ├── services/                       # Core Simulation & Analytics Services
│   │   │   ├── anomalyDetector.js          # Z-score statistical outlier engine
│   │   │   ├── diagnosticEngine.js         # 10 deterministic fault analyzers
│   │   │   ├── qosEngine.js                # Priority queues & bandwidth reservation
│   │   │   ├── recoveryEngine.js           # Multi-factor recovery route ranking
│   │   │   ├── riskScorer.js               # Multi-factor predictive risk score (0-100)
│   │   │   ├── serviceImpact.js            # Clinical service dependency analyzer
│   │   │   └── simulationEngine.js         # Hop-by-hop packet router & health scorer
│   │   ├── tests/                          # Automated Vitest Test Suites
│   │   │   ├── algorithms.test.js          # Dijkstra, BFS & IP validation (12 tests)
│   │   │   ├── api.test.js                 # REST endpoints & validation (5 tests)
│   │   │   ├── integration.test.js         # Full 9-step recovery workflow (1 test)
│   │   │   └── simulation.test.js          # Simulation, risk, SLA & anomaly (10 tests)
│   │   ├── utils/
│   │   │   ├── helpers.js                  # Graph adjacency constructor & math utils
│   │   │   └── seedDemo.js                 # Hospital topology seeder (16 devices, 6 services)
│   │   ├── validators/
│   │   │   └── networkValidator.js         # Zod schemas for payload validation
│   │   ├── app.js                          # Express app configuration & middleware
│   │   └── server.js                       # Server entry point & DB bootstrap
│   ├── .env
│   ├── .env.example
│   └── package.json
└── README.md
```

---

## ⚡ Installation & Quick Start

### Prerequisites
- **Node.js**: v18.0.0 or higher
- **npm**: v9.0.0 or higher
- **MongoDB** (Optional for local persistent storage; in-memory fallback enabled)

### 1. Environment Setup

Copy `.env.example` in `server`:
```bash
cd server
cp .env.example .env
```

Contents of `server/.env`:
```env
PORT=5000
MONGODB_URI=mongodb://localhost:27017/netdoctor
JWT_SECRET=dev-secret-key-not-for-production
NODE_ENV=development
```

### 2. Install Dependencies

In the server directory:
```bash
cd server
npm install
```

In the client directory:
```bash
cd ../client
npm install
```

### 3. Run Automated Tests

Execute all 28 automated test suites across unit algorithms, simulation logic, API schemas, and the 9-step clinical recovery workflow:
```bash
cd server
npm test
```

### 4. Start the Application

Start the backend API server:
```bash
cd server
npm start
# Server listens on http://localhost:5000
```

In a separate terminal, start the frontend development server:
```bash
cd client
npm run dev
# Frontend interface available at http://localhost:3000
```

---

## 🧪 Verified Test Results

All 28 tests in the test suite pass with 100% success rate:

```text
 ✓ src/tests/simulation.test.js  (10 tests)
   • successfully delivers packet over primary shortest path
   • enforces TTL expiration when hop count exceeds TTL limit
   • incorporates congestion penalty and packet loss in latency and drops
   • computes composite network health score within 0 to 100 bounds
   • diagnoses failed devices and missing path routes with evidence
   • detects statistical metric anomalies and threshold breaches
   • computes transparent predictive risk scores bounded between 0 and 100
   • identifies affected clinical services during component failures
   • recommends feasible recovery routes and calculates trade-offs
   • guarantees what-if simulation does not mutate the baseline network

 ✓ src/tests/algorithms.test.js  (12 tests)
   • computes shortest path using Dijkstra algorithm
   • excludes failed nodes from routing path
   • excludes failed links from routing path
   • handles completely disconnected target node correctly
   • finds alternative candidate paths using findAllPaths (K-shortest paths)
   • correctly tests connectivity with BFS
   • identifies disconnected nodes and partitions connected components
   • validates IPv4 formats accurately
   • validates subnet masks correctly
   • determines network addresses and subnet membership
   • detects duplicate IP addresses across devices
   • validates entire network node IP configurations

 ✓ src/tests/integration.test.js  (1 test)
   • executes full 9-step diagnosis, prediction, and recovery lifecycle

 ✓ src/tests/api.test.js  (5 tests)
   • GET /api/health returns 200 and operational status
   • handles 404 for unknown routes cleanly with JSON error
   • rejects invalid network creation with validation errors
   • rejects invalid failure injection parameters
   • rejects invalid packet simulation payload

Test Files  4 passed (4)
Tests       28 passed (28)
```

---

## 🔬 Core Algorithms & Methods

### 1. Shortest Path Routing (Dijkstra + Yen's K-Shortest Paths)
- **Primary Route**: Computes minimal-cost paths across weighted graphs where edge weight is parameterized by physical distance, link latency, and congestion overhead:
  $$\text{weight}(e) = \text{cost} + \frac{\text{latency}}{10}$$
- **Failed Component Exclusion**: Automatically ignores any vertex or edge in the exclusion set (`excludeNodes`, `excludeLinks`).
- **Alternative Paths**: Implements loopless multi-path discovery to identify viable backup routes when primary trunks fail.

### 2. Statistical Anomaly Detection ($Z$-Score)
- Maintains rolling historical telemetry for link latency, packet loss, and link utilization.
- Computes mean ($\mu$) and sample standard deviation ($\sigma$):
  $$Z = \frac{x - \mu}{\sigma}$$
- Flags values with $|Z| > 2.0$ as statistical outliers with safe zero-variance guards ($\sigma = 0$).

### 3. Predictive Device Risk Scoring
- Provides a transparent, non-blackbox 0–100 risk estimate:
  $$\text{Risk} = 0.30 \times F_{\text{hist}} + 0.15 \times L_{\text{curr}} + 0.20 \times P_{\text{loss}} + 0.15 \times U_{\text{bw}} + 0.20 \times A_{\text{freq}}$$
- Classified into: Low (0–25), Moderate (26–50), High (51–75), Critical (76–100).

### 4. Multi-Criteria Autonomous Recovery Ranking
- Scored across 5 operational dimensions:
  $$\text{Score} = 0.25 \times S_{\text{latency}} + 0.25 \times S_{\text{bandwidth}} + 0.20 \times S_{\text{congestion}} + 0.15 \times S_{\text{reliability}} + 0.15 \times S_{\text{clinical\_sla}}$$

---

## ⚠️ Known Limitations & Educational Scope

1. **Simulation Model**: NetDoctor models discrete queueing delays, congestion penalties, and packet drop probabilities for educational visualization. It does not run an actual raw kernel TCP/IP socket stack.
2. **Clinical Safety Notice**: All device models, department mappings, and patient monitoring streams are simulated educational examples. NetDoctor is not designed for direct connection to physical clinical telemetry monitors or active hospital infrastructure.
3. **Layer 3 Boundaries**: Packet routing models hop-by-hop layer-3 reachability and IP subnet matching. Full BGP/OSPF route-flap damping protocols are abstracted to graph recalculations.

---

## 🚀 Recommended Next Steps

1. **Distributed Agent Telemetry**: Add WebSocket streams for real-time bidirectional packet animation across concurrent user sessions.
2. **SNMP / NetFlow Connector**: Support ingesting synthetic SNMP MIB / sFlow exports from virtual Mininet topologies.
3. **AI Root Cause Explanations**: Enable LLM-assisted post-mortem incident reporting via `OPENAI_API_KEY` when configured in `.env`.
