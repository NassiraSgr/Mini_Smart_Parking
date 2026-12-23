# Broker Mosquitto - Smart Parking

Un compte par objet, et des droits limités topic par topic (fichier `acl`).

| Compte | Peut publier | Peut lire |
|---|---|---|
| `esp32_places` | `places/P01`, `places/P02`, `status/esp32_places` | rien |
| `esp32_acces` | `barriere/etat`, `status/esp32_acces` | `places/P01`, `places/P02`, `barriere/commande` |
| `fog_server` | `barriere/commande`, `status/fog_server` | `places/P01`, `places/P02`, `barriere/etat`, `status/#` |

Tous les topics commencent par `smartparking/`.

## 1. Créer les comptes

Dans PowerShell, depuis le dossier `Broker` (chaque commande demande le mot de passe) :

```powershell
$env:Path += ";C:\Program Files\mosquitto"

# -c crée le fichier : seulement pour le premier compte, sinon il est écrasé
mosquitto_passwd -c passwd esp32_places #passwd : esp32_places
mosquitto_passwd passwd esp32_acces #passwd : esp32_acces
mosquitto_passwd passwd fog_server #passwd : fog_server
```

Utiliser des mots de passe nouveaux et différents : l'ancien mot de passe partagé
est visible dans l'historique Git.

Reporter ensuite chaque mot de passe dans :

- `ESP32_Places/include/secrets.h`
- `ESP32_Acces/ESP32_Acces/include/secrets.h`
- `Server/.env`

Le fichier `passwd` est ignoré par Git.

## 2. Lancer le broker

Si Mosquitto tourne déjà comme service Windows, il occupe le port 1883. L'arrêter
d'abord (PowerShell en administrateur) :

```powershell
Stop-Service mosquitto
```

Puis, depuis le dossier `Broker` (les chemins de `mosquitto.conf` sont relatifs) :

```powershell
mosquitto -c mosquitto.conf
```

Pour un ESP32 ou un téléphone sur le réseau, le pare-feu Windows doit autoriser le port 1883
(broker) et le port 3000 (serveur).

## 3. Tester les droits

```powershell
# Autorisé
mosquitto_pub -u esp32_places -P MOT_DE_PASSE -t smartparking/places/P01 -m Libre -r

# Refusé : esp32_places ne peut pas commander la barrière
mosquitto_pub -u esp32_places -P MOT_DE_PASSE -t smartparking/barriere/commande -m OUVRIR

# Refusé : connexion sans compte
mosquitto_pub -t smartparking/places/P01 -m Libre
```

## 4. Journal

Le broker écrit dans `mosquitto.log` (ignoré par Git). Le serveur Node.js lit ce fichier
en continu et trace les refus dans l'audit :

- `Denied PUBLISH from ...` : publication interdite ;
- `Received SUBSCRIBE` : abonnement comparé aux droits `read` du fichier `acl` ;
- `disconnected: not authorised` : compte inconnu ou mauvais mot de passe.

Mosquitto accepte l'abonnement à un topic interdit, mais ne transmet jamais les messages
et n'écrit aucun refus. C'est donc le serveur qui repère l'abonnement interdit. Les fichiers
`acl` et `mosquitto.log` doivent rester dans le même dossier.

Le fichier grossit avec le temps : le supprimer de temps en temps, broker arrêté.
