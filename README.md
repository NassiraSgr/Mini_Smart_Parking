# 🚗 Mini Smart Parking — Projet IoT

## 1. Présentation du projet

Le projet **Mini Smart Parking** consiste à développer un système intelligent de gestion d'un parking à deux places.

Le système permet de :
- Détecter automatiquement si chaque place est libre ou occupée.
- Afficher l'état des places et l'état global du parking.
- Contrôler une barrière d'accès motorisée.
- Transmettre les informations en temps réel grâce au protocole MQTT.
- Superviser et commander le parking depuis une application mobile.

L'objectif est également de mettre en place une architecture événementielle basée sur MQTT et WebSockets, en remplacement du mécanisme classique de Fetch Polling.

## 2. Architecture du projet

Le projet est organisé en quatre parties principales :

```text
Mini_Smart_Parking/
│
├── ESP32_Places/
│   └── Gestion des places de parking
│
├── ESP32_Acces/
│   └── Gestion de la barrière et de l'affichage LCD
│
├── Server/
│   └── Serveur Node.js, MQTT, WebSockets et API REST
│
└── Mobile/
    └── Application mobile React Native
```

### Rôle de chaque partie

| Partie | Responsabilité |
|---|---|
| ESP32_Places | Détecter l'état des deux places et publier les changements via MQTT. |
| ESP32_Acces | Gérer la barrière, l'écran LCD et les indicateurs lumineux globaux. |
| Server | Recevoir les messages MQTT, centraliser les états et communiquer avec l'application mobile. |
| Mobile | Afficher les informations du parking en temps réel et permettre l'ouverture et la fermeture de la barrière. |

## 3. Ta mission : ESP32_Places

Tu es responsable de la partie **ESP32_Places**.

Cette partie utilise un ESP32 et deux capteurs ultrasoniques HC-SR04 pour surveiller les deux places du parking.

### 3.1. Matériel utilisé

- 1 ESP32.
- 2 capteurs ultrasoniques HC-SR04.
- 4 LEDs :
  - LED rouge et LED verte pour P01.
  - LED rouge et LED verte pour P02.

### 3.2. Connexions GPIO

| Composant | Broche ESP32 |
|---|---|
| TRIG P01 | GPIO 5 |
| ECHO P01 | GPIO 18 |
| TRIG P02 | GPIO 19 |
| ECHO P02 | GPIO 21 |
| LED rouge P01 | GPIO 25 |
| LED verte P01 | GPIO 26 |
| LED rouge P02 | GPIO 27 |
| LED verte P02 | GPIO 14 |

Attention : avec des capteurs HC-SR04 alimentés en 5 V, la sortie ECHO doit être adaptée à 3,3 V avant d'être connectée à l'ESP32.

### 3.3. Fonctionnement attendu

Pour chaque place :

- Si la distance mesurée est inférieure à 50 cm : la place est considérée comme occupée.
- Si la distance est supérieure à 50 cm : la place est considérée comme libre.

Les LEDs doivent refléter l'état de chaque place :

| État | LED rouge | LED verte |
|---|---|---|
| Occupée | Allumée | Éteinte |
| Libre | Éteinte | Allumée |

### 3.4. Communication MQTT

L'ESP32 doit publier l'état de chaque place sur les topics suivants :

| Place | Topic MQTT |
|---|---|
| P01 | `smartparking/places/P01` |
| P02 | `smartparking/places/P02` |

Les messages attendus sont exactement :

- `Libre`
- `Occupee`

**Important :** il faut conserver exactement les noms des topics et les valeurs des messages, car les autres parties du projet les utilisent déjà.

La publication doit utiliser :
- MQTT QoS 1.
- Le flag Retained activé (`retain = true`).
- Une publication lors d'un changement d'état, sans générer inutilement des messages identiques en continu.

### 3.5. Configuration réseau

L'ESP32 doit se connecter au Wi-Fi de simulation Wokwi :

- SSID : `Wokwi-GUEST`
- Mot de passe : vide.

Il doit ensuite se connecter au broker Mosquitto configuré pour le projet.

Ne modifie pas les identifiants MQTT partagés sans coordination avec le reste de l'équipe. Ne publie jamais de mot de passe dans le dépôt GitHub.

## 4. Travail à réaliser

Voici les tâches à effectuer :

1. Cloner le dépôt GitHub.
2. Ouvrir le dossier `ESP32_Places` avec VS Code et PlatformIO.
3. Vérifier les connexions des capteurs et des LEDs dans `diagram.json`.
4. Vérifier le fonctionnement de la détection des deux places.
5. Vérifier que les LEDs changent correctement selon l'état de chaque place.
6. Vérifier la connexion au broker Mosquitto.
7. Vérifier la publication MQTT sur les deux topics.
8. Vérifier les valeurs publiées (`Libre` et `Occupee`), le QoS et le Retained.
9. Effectuer des tests avec les deux places simultanément.
10. Signaler les éventuels bugs ou améliorations avant de modifier l'interface avec les autres modules.

## 5. Comment récupérer le projet ?

Dans un terminal PowerShell :

```powershell
git clone https://github.com/NassiraSgr/Mini_Smart_Parking.git
cd Mini_Smart_Parking
```

Ouvrir ensuite le dossier `ESP32_Places` dans VS Code.

Installer les dépendances PlatformIO si nécessaire, puis compiler et lancer la simulation Wokwi.

## 6. Règles de collaboration

Pour garantir le bon fonctionnement de l'intégration :

- Travailler principalement dans le dossier `ESP32_Places`.
- Ne pas modifier les topics MQTT sans prévenir l'équipe.
- Ne pas modifier les formats des messages MQTT.
- Ne pas modifier les dossiers `ESP32_Acces`, `Server` et `Mobile` sans coordination.
- Tester les changements avant de les envoyer sur GitHub.
- Faire des commits avec des messages clairs.

Exemple :

```powershell
git add ESP32_Places
git commit -m "Improve ESP32 places detection"
git push
```

## 7. Objectif final

L'objectif est que les deux ESP32 fonctionnent ensemble :

- **ESP32_Places** détecte les places et transmet leurs états via MQTT.
- **ESP32_Acces** reçoit ces états, actualise l'écran LCD et les LEDs globales, puis contrôle la barrière.
- **Server** centralise les informations et les transmet à l'application mobile via WebSockets.
- **Mobile** permet de consulter le parking et de commander la barrière.

La communication entre toutes les parties doit être cohérente et fonctionner en temps réel.

**Merci de respecter les topics et les formats MQTT définis dans ce document afin de faciliter l'intégration des différentes parties du projet.**
