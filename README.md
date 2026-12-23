# Smart Parking System
### IoT-Based Smart Parking Management with Edge, Fog and Cloud Architecture

[![PlatformIO](https://img.shields.io/badge/PlatformIO-ESP32-orange)](https://platformio.org/)
[![MQTT](https://img.shields.io/badge/Protocol-MQTT-blue)](https://mqtt.org/)
[![Node.js](https://img.shields.io/badge/Backend-Node.js-green)](https://nodejs.org/)
[![React Native](https://img.shields.io/badge/Mobile-React%20Native-blue)](https://reactnative.dev/)
[![MongoDB](https://img.shields.io/badge/Database-MongoDB-green)](https://www.mongodb.com/)

## 1. Project Overview

Smart Parking is an IoT-based parking management system designed to monitor parking space availability, manage vehicle access through an automated barrier, and provide real-time information through a mobile application.

The project is based on an **Edge–Fog–Cloud architecture**. ESP32 microcontrollers collect sensor data and control physical components, an MQTT broker handles communication, and a Node.js server processes information and provides services to the mobile application.

The project is developed progressively through three challenges:

- **Challenge I:** IoT communication and real-time parking management.
- **Challenge II:** Security, access control, reliability and global audit.
- **Challenge III:** Local Cloud integration, historical data visualization and AI-assisted anomaly explanation.

## 2. System Architecture

The system follows a distributed architecture composed of three main layers.

### Edge Layer – ESP32

Two ESP32 modules are responsible for interacting with the physical parking system.

**ESP32_Places**
- Detects vehicle presence using ultrasonic sensors.
- Monitors the availability of parking spaces P01 and P02.
- Publishes parking space states through MQTT.

**ESP32_Acces**
- Controls the automatic entrance barrier using a servo motor.
- Receives parking space information.
- Processes barrier commands.
- Publishes the current barrier state.

### Fog Layer – Node.js and MQTT

The Fog layer handles communication and intermediate processing.

- Mosquitto MQTT broker for message exchange.
- Node.js and Express server for backend services.
- WebSocket for real-time communication with the mobile application.
- Authentication and authorization.
- Access control and parking capacity management.
- Audit logging and system event monitoring.

### Cloud Layer – Challenge III

The planned local Cloud layer will extend the existing system with:

- MongoDB for historical IoT data and audit log persistence.
- React dashboard for temporal visualization and filtering.
- A simple chatbot for querying historical events and explaining anomalies.

## 3. Technologies Used

| Component | Technologies |
|---|---|
| Microcontrollers | ESP32 |
| Sensors | HC-SR04 ultrasonic sensors |
| Actuator | Servo motor |
| Communication | MQTT |
| MQTT Broker | Eclipse Mosquitto |
| Embedded Development | Arduino Framework, PlatformIO |
| Backend | Node.js, Express.js |
| Real-time Communication | WebSocket |
| Mobile Application | React Native, Expo |
| Authentication | JWT and password hashing |
| Database – Challenge III | MongoDB |
| Web Dashboard – Challenge III | React |
| AI Assistant – Challenge III | Rule-based or hybrid approach, optional LLM |

## 4. Main Features

### Challenge I – IoT Communication and Smart Parking

- Real-time detection of vehicle presence.
- Monitoring of two parking spaces.
- MQTT-based communication between ESP32 devices.
- Automated entrance barrier control.
- Real-time communication between the backend and mobile application.
- Display of available and occupied parking spaces.

### Challenge II – Security and Reliability

- MQTT authentication using dedicated user accounts.
- MQTT topic access control through ACL rules.
- Role-based access management.
- Administrator and client permissions.
- Barrier locking when the parking area is full.
- Emergency and exit command handling.
- Last Will and Testament (LWT) for device disconnection detection.
- MQTT QoS and retained messages.
- Audit logging for system events and unauthorized operations.
- Rate limiting and access protection.

### Challenge III – Local Cloud, Dashboard and AI Chatbot

Planned features:

**Historical Data Persistence**
- Store parking space state changes.
- Record barrier state changes.
- Track global parking occupancy.
- Store event sources and timestamps.
- Persist system and audit logs in MongoDB.

**Dashboard and Temporal Visualization**
- Display historical parking activity.
- Visualize parking occupancy over time.
- Monitor barrier activity.
- Filter historical events and audit logs.
- Analyze system activity over selected periods.

**Chatbot for Data Explanation**
- Summarize parking activity over a given period.
- Explain denied access attempts.
- Identify repeated device disconnections.
- Detect rapid parking state changes (flapping).
- Generate explanations grounded in actual MongoDB records.

## 5. MQTT Communication

The system uses the following MQTT topics:

| MQTT Topic | Purpose |
|---|---|
| `smartparking/places/P01` | Parking space P01 status |
| `smartparking/places/P02` | Parking space P02 status |
| `smartparking/barriere/commande` | Barrier control commands |
| `smartparking/barriere/etat` | Barrier current state |
| `smartparking/status/esp32_places` | ESP32_Places connection status |
| `smartparking/status/esp32_acces` | ESP32_Acces connection status |
| `smartparking/status/fog_server` | Fog server connection status |

MQTT enables lightweight communication between the embedded devices and the backend.

## 6. Repository Structure

```text
Mini_Smart_Parking/
│
├── Broker/
│   ├── mosquitto.conf
│   ├── acl
│   └── passwd
│
├── ESP32_Places/
│   └── src/
│       └── main.cpp
│
├── ESP32_Acces/
│   └── src/
│       └── main.cpp
│
├── Server/
│   ├── server.js
│   └── ...
│
├── Mobile/
│   └── ...
│
└── README.md
```

*The structure above summarizes the main project directories. It can be expanded to reflect the final repository structure.*

## 7. Installation and Execution

### Prerequisites

- Visual Studio Code
- PlatformIO extension
- Node.js and npm
- Mosquitto MQTT Broker
- Expo CLI / Expo Go
- MongoDB Community Server (for Challenge III)

### Step 1 – Clone the repository

```bash
git clone https://github.com/NassiraSgr/Mini_Smart_Parking.git

cd Mini_Smart_Parking
```

### Step 2 – Start the MQTT Broker

Configure the Mosquitto broker using the configuration files in the `Broker` directory.

Start Mosquitto with:

```bash
mosquitto -c mosquitto.conf -v
```

### Step 3 – Configure and start the backend

Navigate to the server directory:

```bash
cd Server
npm install
```

Configure the environment variables in a local `.env` file using the project's environment template.

Start the server:

```bash
node server.js
```

### Step 4 – Run the ESP32 simulations

Open the `ESP32_Places` and `ESP32_Acces` projects in Visual Studio Code.

Build and run each project using PlatformIO and the appropriate Wokwi simulation configuration.

### Step 5 – Run the mobile application

```bash
cd Mobile
npm install
npx expo start
```

Configure the API and WebSocket addresses to use the host computer's local network IP address when testing on a physical smartphone.

### Step 6 – Challenge III

The MongoDB service, historical data ingestion, React dashboard and chatbot will be configured as part of the third challenge.

## 8. Security Considerations

The project implements several security mechanisms:

- Dedicated MQTT credentials for system components.
- Topic-based authorization through MQTT ACLs.
- Password hashing.
- JWT-based authentication.
- Role-based access control.
- Server-side validation of sensitive operations.
- Audit logs for monitoring system activity.

**Important:** Credentials, passwords, JWT secrets and environment-specific configuration files must never be committed to the public repository.

## 9. Project Objectives

The main objectives are:

- Apply IoT communication protocols in a real-world use case.
- Design an Edge–Fog–Cloud architecture.
- Implement real-time data exchange.
- Secure communication and access to system resources.
- Develop a mobile interface for parking management.
- Store and analyze historical IoT data.
- Explore anomaly detection and AI-assisted explanations.

## 10. Authors

**Project:** Mini Smart Parking  
**GitHub Repository:** [NassiraSgr/Mini_Smart_Parking](https://github.com/NassiraSgr/Mini_Smart_Parking)

Developed as part of the IoT & Interfacing practical project.

---

